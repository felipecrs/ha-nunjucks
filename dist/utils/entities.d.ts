import { HomeAssistant } from '../models/interfaces/hass';
import { EntityRegistryUpdate } from '../models/interfaces/registries';
/**
 * Forget the fetched entity registry entries, such as after reconnecting to Home Assistant
 */
export declare function resetEntityRegistry(): void;
/**
 * Get the config entry ID of an entity.
 * Read from its device when possible, otherwise from the entity registry, which is fetched on first use.
 * @param {HomeAssistant} hass The Home Assistant object
 * @param {string} entityId The entity ID
 * @returns {string | undefined} The config entry ID, undefined if it has none or it is still being fetched
 */
export declare function getConfigEntryId(hass: HomeAssistant, entityId: string): string | undefined;
/**
 * Get the entity IDs of each config entry, fetching the whole entity registry on first use.
 * Until it arrives, only has the entities whose device tells their config entry.
 * @param {HomeAssistant} hass The Home Assistant object
 */
export declare function getConfigEntryId2EntityIds(hass: HomeAssistant): Record<string, string[]>;
/**
 * window.haNunjucks.entityRegistry, kept for code that reads it, such as universal-remote-card
 */
export declare const entityRegistry: {
    fetchRegistry(): void;
    readonly entityId2ConfigEntryId: Record<string, string | null | undefined>;
    readonly configEntryId2EntityIds: Record<string, string[]>;
};
/**
 * Keep the fetched entity registry entries up to date
 * @param {{ data: EntityRegistryUpdate }} event The entity_registry_updated event
 */
export declare function handleEntityRegistryUpdate({ data, }: {
    data: EntityRegistryUpdate;
}): void;
export declare function is_hidden_entity(hass: HomeAssistant, entity_id: string): boolean;
