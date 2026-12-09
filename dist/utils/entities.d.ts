import { HomeAssistant } from '../models/interfaces/hass';
import { EntityRegistryUpdate } from '../models/interfaces/registries';
/**
 * Get the config entry ID of an entity.
 * Read from its device when that has one config entry of the entity's integration,
 * otherwise from the entity registry, which is fetched on first use.
 * @param {HomeAssistant} hass The Home Assistant object
 * @param {string} entityId The entity ID
 * @returns {string | undefined} The config entry ID, undefined if it has none or it is still being fetched
 */
export declare function getConfigEntryId(hass: HomeAssistant, entityId: string): string | undefined;
/**
 * Fetch the whole entity registry the first time this is called.
 * Only needed for entities missing from hass.entities, such as disabled ones.
 * @param {HomeAssistant} hass The Home Assistant object
 * @returns {boolean} Whether the whole entity registry has been fetched
 */
export declare function fetchEntityRegistry(hass: HomeAssistant): boolean;
/**
 * Keep the fetched entity registry entries up to date
 * @param {{ data: EntityRegistryUpdate }} event The entity_registry_updated event
 */
export declare function handleEntityRegistryUpdate({ data, }: {
    data: EntityRegistryUpdate;
}): void;
export declare function is_hidden_entity(hass: HomeAssistant, entity_id: string): boolean;
