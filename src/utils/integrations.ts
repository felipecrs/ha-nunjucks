import { HomeAssistant } from '../models/interfaces/hass';
import { getConfigEntryId2EntityIds } from './entities';

export function integration_entities(hass: HomeAssistant, integration: string) {
	try {
		if (!integration) {
			return [];
		}

		// Integration
		const entityIds: string[] = [];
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
		const configEntryIds =
			window.haNunjucks.configEntries.title2EntryId[integration];
		if (!configEntryIds) {
			return [];
		}
		const configEntryId2EntityIds = getConfigEntryId2EntityIds(hass);
		for (const entryId of configEntryIds) {
			entityIds.push(...(configEntryId2EntityIds[entryId] ?? []));
		}
		entityIds.sort();
		return entityIds;
	} catch {
		return [];
	}
}
