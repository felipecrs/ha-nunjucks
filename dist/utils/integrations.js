import { fetchEntityRegistry } from './entities';
export function integration_entities(hass, integration) {
    try {
        if (!integration) {
            return [];
        }
        // Integration
        const entityIds = [];
        for (const entityId in hass.entities) {
            if (hass.entities[entityId].platform == integration) {
                entityIds.push(entityId);
            }
        }
        if (entityIds.length) {
            entityIds.sort();
            return entityIds;
        }
        // Config entry title
        const configEntryIds = window.haNunjucks.configEntries.title2EntryId[integration];
        if (!configEntryIds || !fetchEntityRegistry(hass)) {
            return [];
        }
        const { entityId2ConfigEntryId } = window.haNunjucks.entityRegistry;
        for (const entityId in entityId2ConfigEntryId) {
            if (configEntryIds.includes(entityId2ConfigEntryId[entityId])) {
                entityIds.push(entityId);
            }
        }
        entityIds.sort();
        return entityIds;
    }
    catch {
        return [];
    }
}
