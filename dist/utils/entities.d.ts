import { HomeAssistant } from '../models/interfaces/hass';
interface EntityRegistry {
    entityId2ConfigEntryId: Record<string, string>;
    configEntryId2EntityIds: Record<string, string[]>;
}
/**
 * Fetch the entity registry again if it was needed, after a delay since the last call
 * @param {number} delay The delay in milliseconds
 */
export declare function refetchEntityRegistry(delay: number): void;
/**
 * Forget the entity registry, for tests
 */
export declare function resetEntityRegistry(): void;
/**
 * Get the entity registry, fetching it the first time it is needed.
 * Until it arrives, only has the entities whose device tells their config entry.
 * @param {HomeAssistant} [hass] The Home Assistant object
 */
export declare function getEntityRegistry(hass?: HomeAssistant): EntityRegistry;
/**
 * Get the config entry ID of an entity, from its device when possible, otherwise from the entity registry
 * @param {HomeAssistant} hass The Home Assistant object
 * @param {string} entityId The entity ID
 */
export declare function getConfigEntryId(hass: HomeAssistant, entityId: string): string | undefined;
/**
 * window.haNunjucks.entityRegistry, kept for code that reads it, such as universal-remote-card
 */
export declare const entityRegistry: {
    fetchRegistry(): void;
    readonly entityId2ConfigEntryId: Record<string, string>;
    readonly configEntryId2EntityIds: Record<string, string[]>;
};
export declare function is_hidden_entity(hass: HomeAssistant, entity_id: string): boolean;
export {};
