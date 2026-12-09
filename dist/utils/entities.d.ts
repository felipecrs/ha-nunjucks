import { HomeAssistant } from '../models/interfaces/hass';
interface EntityRegistry {
    entityId2ConfigEntryId: Record<string, string>;
    configEntryId2EntityIds: Record<string, string[]>;
}
/**
 * Get the entity registry, fetching it the first time it is needed.
 * Until it arrives, only has the entities whose device tells their config entry.
 * @param {HomeAssistant} hass The Home Assistant object
 */
export declare function getEntityRegistry(hass: HomeAssistant): EntityRegistry;
/**
 * Get the config entry ID of an entity, from its device when possible, otherwise from the entity registry
 * @param {HomeAssistant} hass The Home Assistant object
 * @param {string} entityId The entity ID
 */
export declare function getConfigEntryId(hass: HomeAssistant, entityId: string): string;
/**
 * window.haNunjucks.entityRegistry, kept for code that reads it, such as universal-remote-card
 */
export declare const entityRegistry: {
    fetchRegistry(): void;
    readonly entityId2ConfigEntryId: Record<string, string>;
    readonly configEntryId2EntityIds: Record<string, string[]>;
};
/**
 * Fetch the entity registry again after it changes, once it was needed
 */
export declare function handleEntityRegistryUpdate(): void;
/**
 * Forget the entity registry, such as after reconnecting to Home Assistant
 */
export declare function resetEntityRegistry(): void;
export declare function is_hidden_entity(hass: HomeAssistant, entity_id: string): boolean;
export {};
