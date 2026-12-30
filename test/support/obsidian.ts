// A stand-in for the "obsidian" module, which only exists inside the app. Modules
// under test import these names, and some extend the classes at load time, so each
// has to exist; none of them is called by the code the tests reach.
export class App {}
export class TFile {}
export class Component {}
export class Events {}
export class MarkdownView {}
export class FileView {}
export class Menu {}
export class Notice {}
export class Plugin extends Component {}
export class PluginSettingTab {}
export const normalizePath = (path: string): string => path;
export const getAllTags = (): string[] | null => null;
export const Platform = { isDesktopApp: false };
export class Modal {}
export class FuzzySuggestModal {}
export class Setting {}
export class TFolder {}
export const setIcon = (): void => {};
export class SuggestModal {}
export class MarkdownPreviewRenderer {
	static registerPostProcessor(): void {}
	static unregisterPostProcessor(): void {}
}
export const getIconIds = (): string[] => [];
export const editorLivePreviewField = {};
export class ButtonComponent {}
export class DropdownComponent {}
export class SearchComponent {}
export class SliderComponent {}
export const debounce = <T extends unknown[]>(fn: (...args: T) => void): ((...args: T) => void) => fn;
export const requestUrl = (): Promise<never> => Promise.reject(new Error("No network in tests"));
export class AbstractInputSuggest {}
export const setTooltip = (): void => {};
