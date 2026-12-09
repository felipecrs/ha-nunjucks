// Home Assistant's entity ID format: it rejects a whole request for one invalid entity ID
const ENTITY_ID = /^(?!.*__)[\da-z](?:[\da-z_]*[\da-z])?\.[\da-z](?:[\da-z_]*[\da-z])?$/;
let queue;
/**
 * Fetch the config entry ID of an entity from the entity registry.
 * Entities requested in the same tick share one request.
 * @param {string} entityId The entity ID
 */
function fetchConfigEntryId(entityId) {
    const { entityId2ConfigEntryId } = window.haNunjucks.entityRegistry;
    if (!(entityId in entityId2ConfigEntryId)) {
        // Mark as requested so renders until the reply don't request it again
        entityId2ConfigEntryId[entityId] = undefined;
    }
    if (!queue) {
        queue = new Set();
        setTimeout(async () => {
            const entityIds = [...queue];
            queue = undefined;
            const { entityId2ConfigEntryId } = window.haNunjucks.entityRegistry;
            try {
                const entries = await window.haNunjucks.hass.connection.sendMessagePromise({
                    type: 'config/entity_registry/get_entries',
                    entity_ids: entityIds,
                });
                for (const entityId of entityIds) {
                    entityId2ConfigEntryId[entityId] =
                        entries[entityId]?.config_entry_id ?? null;
                }
            }
            catch {
                // Let the next render request them again
                for (const entityId of entityIds) {
                    if (entityId2ConfigEntryId[entityId] === undefined) {
                        delete entityId2ConfigEntryId[entityId];
                    }
                }
            }
        });
    }
    queue.add(entityId);
}
/**
 * Get the config entry ID of an entity.
 * Read from its device when that has one config entry of the entity's integration,
 * otherwise from the entity registry, which is fetched on first use.
 * @param {HomeAssistant} hass The Home Assistant object
 * @param {string} entityId The entity ID
 * @returns {string | undefined} The config entry ID, undefined if it has none or it is still being fetched
 */
export function getConfigEntryId(hass, entityId) {
    const entity = hass.entities?.[entityId];
    const device = hass.devices?.[entity?.device_id ?? ''];
    // Devices have a single config_entry_id since Home Assistant 2026.8
    const deviceEntryIds = device?.config_entry_id
        ? [device.config_entry_id]
        : (device?.config_entries ?? []);
    // An entity can belong to a device of another integration, such as a helper
    const entryIds = deviceEntryIds.filter((entryId) => window.haNunjucks.configEntries.entryId[entryId]?.domain ==
        entity.platform);
    if (entryIds.length == 1) {
        return entryIds[0];
    }
    const { entityId2ConfigEntryId, loaded } = window.haNunjucks.entityRegistry;
    if (!(entityId in entityId2ConfigEntryId) &&
        !loaded &&
        ENTITY_ID.test(String(entityId).toLowerCase())) {
        fetchConfigEntryId(entityId);
    }
    return entityId2ConfigEntryId[entityId] ?? undefined;
}
/**
 * Fetch the whole entity registry the first time this is called.
 * Only needed for entities missing from hass.entities, such as disabled ones.
 * @param {HomeAssistant} hass The Home Assistant object
 * @returns {boolean} Whether the whole entity registry has been fetched
 */
export function fetchEntityRegistry(hass) {
    const registry = window.haNunjucks.entityRegistry;
    if (registry.loaded == undefined) {
        registry.loaded = false;
        (async () => {
            try {
                // TODO: use the config_entry_ids filter of config/entity_registry/list once https://github.com/home-assistant/core/pull/197548 is released
                const entities = await hass.connection.sendMessagePromise({
                    type: 'config/entity_registry/list',
                });
                for (const entity of entities) {
                    registry.entityId2ConfigEntryId[entity.entity_id] =
                        entity.config_entry_id ?? null;
                }
                registry.loaded = true;
            }
            catch {
                registry.loaded = undefined;
            }
        })();
    }
    return registry.loaded;
}
/**
 * Keep the fetched entity registry entries up to date
 * @param {{ data: EntityRegistryUpdate }} event The entity_registry_updated event
 */
export function handleEntityRegistryUpdate({ data, }) {
    const { entityId2ConfigEntryId, loaded } = window.haNunjucks.entityRegistry;
    if (data.old_entity_id && data.old_entity_id in entityId2ConfigEntryId) {
        entityId2ConfigEntryId[data.entity_id] =
            entityId2ConfigEntryId[data.old_entity_id];
        delete entityId2ConfigEntryId[data.old_entity_id];
    }
    if (data.action == 'remove') {
        entityId2ConfigEntryId[data.entity_id] = null;
    }
    else if ((data.action == 'create' || 'config_entry_id' in (data.changes ?? {})) &&
        (loaded || data.entity_id in entityId2ConfigEntryId)) {
        fetchConfigEntryId(data.entity_id);
    }
}
export function is_hidden_entity(hass, entity_id) {
    try {
        return hass.entities[entity_id].hidden ?? false;
    }
    catch {
        return false;
    }
}
