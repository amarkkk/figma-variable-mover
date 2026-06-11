"use strict";
// ==============================================
// Variable Mover - Figma Plugin Backend
// ==============================================
// Caches
var variableCache = new Map();
var collectionCache = new Map();
// ==============================================
// Cache Management
// ==============================================
async function refreshVariableCaches() {
    variableCache.clear();
    collectionCache.clear();
    var variables = await figma.variables.getLocalVariablesAsync();
    var collections = await figma.variables.getLocalVariableCollectionsAsync();
    for (var i = 0; i < variables.length; i++) {
        variableCache.set(variables[i].id, variables[i]);
    }
    for (var i = 0; i < collections.length; i++) {
        collectionCache.set(collections[i].id, collections[i]);
    }
}
// ==============================================
// Load Variables
// ==============================================
async function handleLoadVariables() {
    await refreshVariableCaches();
    var collectionsData = [];
    collectionCache.forEach((collection) => {
        var collectionVariables = [];
        collection.variableIds.forEach((varId) => {
            var variable = variableCache.get(varId);
            if (variable) {
                collectionVariables.push({
                    id: variable.id,
                    name: variable.name,
                    resolvedType: variable.resolvedType,
                    description: variable.description,
                    hiddenFromPublishing: variable.hiddenFromPublishing,
                    scopes: variable.scopes,
                    collectionId: collection.id,
                    collectionName: collection.name,
                });
            }
        });
        collectionsData.push({
            id: collection.id,
            name: collection.name,
            modes: collection.modes.map((m) => ({ modeId: m.modeId, name: m.name })),
            variableCount: collectionVariables.length,
            variables: collectionVariables,
        });
    });
    figma.ui.postMessage({
        type: "variables-loaded",
        collections: collectionsData,
    });
}
// ==============================================
// Find References
// ==============================================
function findUpstreamAliases(variable) {
    var upstream = [];
    var values = Object.values(variable.valuesByMode);
    for (var i = 0; i < values.length; i++) {
        var value = values[i];
        if (typeof value === "object" &&
            value !== null &&
            "type" in value &&
            value.type === "VARIABLE_ALIAS") {
            upstream.push(value.id);
        }
    }
    return [...new Set(upstream)];
}
function findDownstreamAliases(variableId) {
    var downstream = [];
    variableCache.forEach((variable) => {
        var values = Object.values(variable.valuesByMode);
        for (var i = 0; i < values.length; i++) {
            var value = values[i];
            if (typeof value === "object" &&
                value !== null &&
                "type" in value &&
                value.type === "VARIABLE_ALIAS") {
                if (value.id === variableId) {
                    downstream.push(variable);
                    break;
                }
            }
        }
    });
    return downstream;
}
async function findBoundNodes(variableId) {
    var boundNodes = [];
    async function scanNode(node) {
        if ("boundVariables" in node && node.boundVariables) {
            var boundVars = node.boundVariables;
            var keys = Object.keys(boundVars);
            for (var k = 0; k < keys.length; k++) {
                var key = keys[k];
                var binding = boundVars[key];
                if (Array.isArray(binding)) {
                    for (var j = 0; j < binding.length; j++) {
                        var alias = binding[j];
                        if (alias && "id" in alias && alias.id === variableId) {
                            boundNodes.push({ node: node, propertyKey: key, bindingIndex: j });
                        }
                    }
                }
                else if (binding && "id" in binding && binding.id === variableId) {
                    boundNodes.push({ node: node, propertyKey: key });
                }
            }
        }
        if ("children" in node) {
            var children = node.children;
            for (var c = 0; c < children.length; c++) {
                await scanNode(children[c]);
            }
        }
    }
    for (var p = 0; p < figma.root.children.length; p++) {
        var page = figma.root.children[p];
        for (var n = 0; n < page.children.length; n++) {
            await scanNode(page.children[n]);
        }
    }
    return boundNodes;
}
// ==============================================
// Preview Move
// ==============================================
async function handlePreviewMove(selectedVariableIds, destinationCollectionId) {
    await refreshVariableCaches();
    var destCollection = collectionCache.get(destinationCollectionId);
    if (!destCollection) {
        figma.ui.postMessage({
            type: "preview-result",
            error: "Destination collection not found",
        });
        return;
    }
    var selectedSet = new Set(selectedVariableIds);
    var upstreamConnections = 0;
    var downstreamConnections = 0;
    var totalBindings = 0;
    var nameConflicts = [];
    var relatedUpstream = new Map();
    var relatedDownstream = new Map();
    // Get existing variable names in destination
    var existingNames = new Set();
    destCollection.variableIds.forEach((id) => {
        var v = variableCache.get(id);
        if (v)
            existingNames.add(v.name);
    });
    // Get source collection for mode comparison
    var sourceCollectionId = null;
    for (var i = 0; i < selectedVariableIds.length; i++) {
        var varId = selectedVariableIds[i];
        var variable = variableCache.get(varId);
        if (!variable)
            continue;
        if (!sourceCollectionId) {
            sourceCollectionId = variable.variableCollectionId;
        }
        // Check name conflicts
        if (existingNames.has(variable.name)) {
            nameConflicts.push(variable.name);
        }
        // Count upstream (variables this one aliases to)
        var upstreamIds = findUpstreamAliases(variable);
        for (var u = 0; u < upstreamIds.length; u++) {
            var upId = upstreamIds[u];
            if (!selectedSet.has(upId)) {
                var upVar = variableCache.get(upId);
                if (upVar) {
                    var existing = relatedUpstream.get(upId);
                    if (existing) {
                        existing.count++;
                    }
                    else {
                        relatedUpstream.set(upId, { name: upVar.name, count: 1 });
                    }
                }
            }
            upstreamConnections++;
        }
        // Count downstream (variables that alias to this one)
        var downstreamVars = findDownstreamAliases(varId);
        for (var d = 0; d < downstreamVars.length; d++) {
            var downVar = downstreamVars[d];
            if (!selectedSet.has(downVar.id)) {
                var existing = relatedDownstream.get(downVar.id);
                if (existing) {
                    existing.count++;
                }
                else {
                    relatedDownstream.set(downVar.id, { name: downVar.name, count: 1 });
                }
            }
            downstreamConnections++;
        }
        // Count component bindings
        var bindings = await findBoundNodes(varId);
        totalBindings += bindings.length;
        // Throttle progress updates — emit every 10 vars to avoid flooding the message queue
        if ((i + 1) % 10 === 0 || i + 1 === selectedVariableIds.length) {
            figma.ui.postMessage({
                type: 'progress',
                label: 'Analyzing connections\u2026 (' + (i + 1) + '/' + selectedVariableIds.length + ')',
                percentage: Math.round((i + 1) / selectedVariableIds.length * 100)
            });
        }
    }
    // Check mode mismatch
    var modeWarning = null;
    if (sourceCollectionId) {
        var sourceCollection = collectionCache.get(sourceCollectionId);
        if (sourceCollection) {
            var sourceNames = sourceCollection.modes.map((m) => m.name);
            var destNames = destCollection.modes.map((m) => m.name);
            var hasMismatch = sourceNames.length !== destNames.length ||
                sourceNames.some((n, i) => n !== destNames[i]);
            if (hasMismatch) {
                modeWarning = {
                    hasMismatch: true,
                    sourceModes: sourceNames,
                    destModes: destNames,
                };
            }
        }
    }
    var result = {
        variablesToMove: selectedVariableIds.length,
        upstreamConnections: upstreamConnections,
        downstreamConnections: downstreamConnections,
        componentBindings: totalBindings,
        modeWarning: modeWarning,
        nameConflicts: nameConflicts,
        relatedVariables: {
            upstream: Array.from(relatedUpstream.entries()).map(([id, data]) => ({
                id: id,
                name: data.name,
            })),
            downstream: Array.from(relatedDownstream.entries()).map(([id, data]) => ({
                id: id,
                name: data.name,
            })),
        },
    };
    figma.ui.postMessage({ type: "preview-result", result: result });
}
// ==============================================
// Execute Move
// ==============================================
async function handleExecuteMove(selectedVariableIds, destinationCollectionId) {
    await refreshVariableCaches();
    var destCollection = collectionCache.get(destinationCollectionId);
    if (!destCollection) {
        figma.ui.postMessage({
            type: "move-result",
            error: "Destination collection not found",
        });
        return;
    }
    var result = {
        success: true,
        moved: [],
        upstreamRewired: 0,
        downstreamRewired: 0,
        bindingsUpdated: 0,
        nodesAffected: 0,
        deleted: 0,
        relatedVariables: { upstream: [], downstream: [] },
        errors: [],
    };
    var selectedSet = new Set(selectedVariableIds);
    var oldToNewMap = new Map();
    var affectedNodes = new Set();
    var movedVarNewIds = [];
    // Get existing variable names in destination
    var existingNames = new Set();
    destCollection.variableIds.forEach((id) => {
        var v = variableCache.get(id);
        if (v)
            existingNames.add(v.name);
    });
    // Get source collection for mode mapping
    var sourceCollectionId = null;
    for (var i = 0; i < selectedVariableIds.length; i++) {
        var v = variableCache.get(selectedVariableIds[i]);
        if (v) {
            sourceCollectionId = v.variableCollectionId;
            break;
        }
    }
    var sourceCollection = sourceCollectionId
        ? collectionCache.get(sourceCollectionId)
        : null;
    var sourceModeIds = sourceCollection
        ? sourceCollection.modes.map((m) => m.modeId)
        : [];
    var destModeIds = destCollection.modes.map((m) => m.modeId);
    // Track related variables
    var relatedUpstream = new Map();
    var relatedDownstream = new Map();
    try {
        // Step 1: Create new variables in destination collection
        for (var i = 0; i < selectedVariableIds.length; i++) {
            var oldVarId = selectedVariableIds[i];
            var oldVar = variableCache.get(oldVarId);
            if (!oldVar) {
                result.errors.push("Variable not found: " + oldVarId);
                continue;
            }
            var newName = oldVar.name;
            if (existingNames.has(newName)) {
                newName = oldVar.name + "--imported";
                // Keep adding suffix if still conflicts
                var suffix = 2;
                while (existingNames.has(newName)) {
                    newName = oldVar.name + "--imported-" + suffix;
                    suffix++;
                }
            }
            existingNames.add(newName);
            // Create new variable
            var newVar = figma.variables.createVariable(newName, destCollection.id, oldVar.resolvedType);
            // Copy properties
            newVar.description = oldVar.description;
            newVar.hiddenFromPublishing = oldVar.hiddenFromPublishing;
            newVar.scopes = oldVar.scopes;
            // Copy mode values (map by position)
            for (var m = 0; m < destModeIds.length; m++) {
                var destModeId = destModeIds[m];
                var sourceModeId = sourceModeIds[m] || sourceModeIds[0];
                var value = oldVar.valuesByMode[sourceModeId];
                if (value !== undefined) {
                    // Check if value is an alias to another selected variable
                    if (typeof value === "object" &&
                        value !== null &&
                        "type" in value &&
                        value.type === "VARIABLE_ALIAS") {
                        var aliasId = value.id;
                        // Will be rewired later if it points to a selected variable
                        // For now, keep the alias as-is
                    }
                    newVar.setValueForMode(destModeId, value);
                }
            }
            oldToNewMap.set(oldVarId, newVar);
            movedVarNewIds.push(newVar.id);
            result.moved.push({ oldName: oldVar.name, newName: newName });
        }
        figma.ui.postMessage({ type: 'progress', label: 'Creating variables\u2026', percentage: 20 });
        // Step 2: Rewire internal references (selected variables pointing to other selected variables)
        oldToNewMap.forEach((newVar, oldVarId) => {
            var destModeList = destCollection.modes;
            for (var m = 0; m < destModeList.length; m++) {
                var destModeId = destModeList[m].modeId;
                var value = newVar.valuesByMode[destModeId];
                if (typeof value === "object" &&
                    value !== null &&
                    "type" in value &&
                    value.type === "VARIABLE_ALIAS") {
                    var aliasId = value.id;
                    var newTarget = oldToNewMap.get(aliasId);
                    if (newTarget) {
                        // Rewire to new variable
                        newVar.setValueForMode(destModeId, {
                            type: "VARIABLE_ALIAS",
                            id: newTarget.id,
                        });
                    }
                }
            }
        });
        // Step 3: Track upstream connections (variables that feed into moved variables)
        for (var i = 0; i < selectedVariableIds.length; i++) {
            var oldVarId = selectedVariableIds[i];
            var oldVar = variableCache.get(oldVarId);
            if (!oldVar)
                continue;
            var upstreamIds = findUpstreamAliases(oldVar);
            for (var u = 0; u < upstreamIds.length; u++) {
                var upId = upstreamIds[u];
                if (!selectedSet.has(upId)) {
                    var upVar = variableCache.get(upId);
                    if (upVar) {
                        var existing = relatedUpstream.get(upId);
                        if (existing) {
                            existing.feedsInto++;
                        }
                        else {
                            relatedUpstream.set(upId, { name: upVar.name, feedsInto: 1 });
                        }
                    }
                }
                result.upstreamRewired++;
            }
        }
        // Step 4: Rewire downstream references (variables pointing to moved variables)
        for (var i = 0; i < selectedVariableIds.length; i++) {
            var oldVarId = selectedVariableIds[i];
            var newVarForDownstream = oldToNewMap.get(oldVarId);
            if (!newVarForDownstream)
                continue;
            var downstreamVars = findDownstreamAliases(oldVarId);
            for (var d = 0; d < downstreamVars.length; d++) {
                var downVar = downstreamVars[d];
                if (selectedSet.has(downVar.id))
                    continue; // Already handled internally
                // Track related downstream
                var existingDown = relatedDownstream.get(downVar.id);
                if (existingDown) {
                    existingDown.fedBy++;
                }
                else {
                    relatedDownstream.set(downVar.id, { name: downVar.name, fedBy: 1 });
                }
                // Rewire this downstream variable to point to new variable
                var downCollection = collectionCache.get(downVar.variableCollectionId);
                if (!downCollection)
                    continue;
                var modeIds = downCollection.modes.map((m) => m.modeId);
                for (var m = 0; m < modeIds.length; m++) {
                    var modeId = modeIds[m];
                    var value = downVar.valuesByMode[modeId];
                    if (typeof value === "object" &&
                        value !== null &&
                        "type" in value &&
                        value.type === "VARIABLE_ALIAS" &&
                        value.id === oldVarId) {
                        downVar.setValueForMode(modeId, {
                            type: "VARIABLE_ALIAS",
                            id: newVarForDownstream.id,
                        });
                        result.downstreamRewired++;
                    }
                }
            }
        }
        figma.ui.postMessage({ type: 'progress', label: 'Rewiring connections\u2026', percentage: 60 });
        // Step 5: Rewire component bindings
        for (var i = 0; i < selectedVariableIds.length; i++) {
            var oldVarId = selectedVariableIds[i];
            var newVarForBindings = oldToNewMap.get(oldVarId);
            if (!newVarForBindings)
                continue;
            var boundNodes = await findBoundNodes(oldVarId);
            for (var b = 0; b < boundNodes.length; b++) {
                var binding = boundNodes[b];
                var node = binding.node;
                var key = binding.propertyKey;
                try {
                    await rebindVariable(node, key, newVarForBindings, binding.bindingIndex);
                    result.bindingsUpdated++;
                    affectedNodes.add(node.id);
                }
                catch (err) {
                    result.errors.push("Failed to rebind " + key + " on node " + node.name + ": " + err);
                }
            }
        }
        result.nodesAffected = affectedNodes.size;
        figma.ui.postMessage({ type: 'progress', label: 'Updating component bindings\u2026', percentage: 80 });
        // Step 6: Delete original variables
        for (var i = 0; i < selectedVariableIds.length; i++) {
            var oldVarId = selectedVariableIds[i];
            var oldVar = variableCache.get(oldVarId);
            if (oldVar) {
                try {
                    oldVar.remove();
                    result.deleted++;
                }
                catch (err) {
                    result.errors.push("Failed to delete variable: " + err);
                }
            }
        }
        figma.ui.postMessage({ type: 'progress', label: 'Cleaning up\u2026', percentage: 95 });
        // Compile related variables for summary
        result.relatedVariables.upstream = Array.from(relatedUpstream.entries()).map(([id, data]) => ({ name: data.name, feedsInto: data.feedsInto }));
        result.relatedVariables.downstream = Array.from(relatedDownstream.entries()).map(([id, data]) => ({ name: data.name, fedBy: data.fedBy }));
        // Attach undo data so UI can register this in history
        result.undoData = {
            movedVarIds: movedVarNewIds,
            originalCollectionId: sourceCollectionId || '',
        };
        figma.notify("Moved " +
            result.moved.length +
            " variables to " +
            destCollection.name, { timeout: 3000 });
    }
    catch (err) {
        result.success = false;
        result.errors.push("Move operation failed: " + err);
    }
    figma.ui.postMessage({ type: "move-result", result: result });
}
// ==============================================
// Rebind Variable Helper
// ==============================================
async function rebindVariable(node, propertyKey, newVariable, bindingIndex) {
    // Handle paint bindings (fills, strokes)
    if ((propertyKey === "fills" || propertyKey === "strokes") &&
        propertyKey in node) {
        var paints = node[propertyKey].slice();
        var idx = bindingIndex !== undefined ? bindingIndex : 0;
        if (paints.length > idx && paints[idx].type === "SOLID") {
            var newPaint = figma.variables.setBoundVariableForPaint(paints[idx], "color", newVariable);
            paints[idx] = newPaint;
            node[propertyKey] = paints;
        }
        return;
    }
    // Handle other bindable properties
    if ("setBoundVariable" in node) {
        node.setBoundVariable(propertyKey, newVariable);
    }
}
// ==============================================
// Message Handler
// ==============================================
var currentWindowSize = { w: 1280, h: 720 };
var windowSizePersistTimer = null;
function clampWindowSize(size) {
    var minWidth = 900;
    var minHeight = 600;
    var width = typeof (size === null || size === void 0 ? void 0 : size.w) === "number" ? size.w : currentWindowSize.w;
    var height = typeof (size === null || size === void 0 ? void 0 : size.h) === "number" ? size.h : currentWindowSize.h;
    return {
        w: Math.max(minWidth, Math.round(width)),
        h: Math.max(minHeight, Math.round(height)),
    };
}
function persistWindowSize() {
    figma.clientStorage.setAsync("windowSize", currentWindowSize).catch(function () { });
}
function scheduleWindowSizePersist() {
    if (windowSizePersistTimer !== null) {
        clearTimeout(windowSizePersistTimer);
    }
    windowSizePersistTimer = setTimeout(function () {
        windowSizePersistTimer = null;
        persistWindowSize();
    }, 250);
}
function persistWindowSizeNow() {
    if (windowSizePersistTimer !== null) {
        clearTimeout(windowSizePersistTimer);
        windowSizePersistTimer = null;
    }
    persistWindowSize();
}
figma.showUI(__html__, { width: 1280, height: 720, themeColors: false });
// Restore previous window size
figma.clientStorage.getAsync("windowSize").then((size) => {
    if (size) {
        currentWindowSize = clampWindowSize(size);
        figma.ui.resize(currentWindowSize.w, currentWindowSize.h);
    }
});
// Restore saved theme
figma.clientStorage.getAsync("theme").then((theme) => {
    figma.ui.postMessage({ type: "theme-loaded", theme: theme || "light" });
});
figma.ui.onmessage = async function (msg) {
    try {
        switch (msg.type) {
            case "load-variables":
                await handleLoadVariables();
                break;
            case "preview-move":
                await handlePreviewMove(msg.selectedVariableIds, msg.destinationCollectionId);
                break;
            case "execute-move":
                await handleExecuteMove(msg.selectedVariableIds, msg.destinationCollectionId);
                break;
            case "undo-move":
            case "redo-move":
                // Both operations move variables from their current collection back/forward —
                // the undoData payload carries the correct target IDs and destination.
                if (msg.undoData && msg.undoData.movedVarIds && msg.undoData.originalCollectionId) {
                    await handleExecuteMove(msg.undoData.movedVarIds, msg.undoData.originalCollectionId);
                }
                break;
            case "resize":
                currentWindowSize = clampWindowSize(msg.size);
                figma.ui.resize(currentWindowSize.w, currentWindowSize.h);
                scheduleWindowSizePersist();
                break;
            case "persist-size":
                persistWindowSizeNow();
                break;
            case "set-theme":
                figma.clientStorage.setAsync("theme", msg.theme);
                break;
            case "close":
                figma.closePlugin();
                break;
        }
    }
    catch (error) {
        console.error("Plugin error:", error);
        figma.ui.postMessage({ type: "error", message: String(error) });
        figma.notify("Error: " + String(error), { error: true });
    }
};
