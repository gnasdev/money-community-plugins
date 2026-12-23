declare module "gnas" {
  export type AppId = "engreel" | "money";

  export interface PluginManifest {
    id: string;
    name: string;
    version: string;
    minAppVersion: string;
    author: string;
    description: string;
    apps: AppId[];
    authorUrl?: string;
    fundingUrl?: string;
  }

  export interface Command {
    id: string;
    name: string;
    callback: () => void | Promise<void>;
  }

  export interface EventRef {
    off(): void;
  }

  export interface Workspace {
    openView(type: string): void;
    getPath(): string;
    on(event: "route-change", callback: (path: string) => void): EventRef;
  }

  export interface MoneyData {
    getWallets(): Promise<{ id: string; name: string; currency: string; balance: number }[]>;
    getCategories(): Promise<{ id: string; name: string; type: string }[]>;
    getTransactions(params: {
      walletId: string;
      from?: string;
      to?: string;
    }): Promise<{ id: string; type: string; amount: number; categoryId: string; note: string; time: string }[]>;
  }

  export interface App {
    readonly id: AppId;
    readonly apiVersion: string;
    readonly locale: string;
    readonly workspace: Workspace;
    readonly money?: MoneyData;
  }

  export class Plugin {
    readonly app: App;
    readonly manifest: PluginManifest;
    constructor(app: App, manifest: PluginManifest);
    onload(): void | Promise<void>;
    onunload(): void;
    addCommand(command: Command): void;
    registerView(type: string, creator: () => ItemView): void;
    addSettingTab(tab: PluginSettingTab): void;
    loadData(): Promise<unknown>;
    saveData(data: unknown): Promise<void>;
    register(dispose: () => void): void;
    registerEvent(ref: EventRef): void;
    registerDomEvent(target: EventTarget, type: string, callback: EventListener): void;
    registerInterval(handle: number): number;
  }

  export abstract class ItemView {
    containerEl: HTMLElement;
    abstract getViewType(): string;
    abstract getDisplayText(): string;
    onOpen(): void | Promise<void>;
    onClose(): void | Promise<void>;
  }

  export abstract class PluginSettingTab {
    containerEl: HTMLElement;
    readonly app: App;
    readonly plugin: Plugin;
    constructor(app: App, plugin: Plugin);
    abstract display(): void;
    hide(): void;
  }

  export interface TextControl {
    setValue(value: string): this;
    setPlaceholder(value: string): this;
    onChange(callback: (value: string) => void): this;
  }

  export interface ToggleControl {
    setValue(value: boolean): this;
    onChange(callback: (value: boolean) => void): this;
  }

  export interface DropdownControl {
    addOption(value: string, label: string): this;
    setValue(value: string): this;
    onChange(callback: (value: string) => void): this;
  }

  export interface ButtonControl {
    setButtonText(value: string): this;
    onClick(callback: () => void): this;
  }

  export class Setting {
    constructor(containerEl: HTMLElement);
    setName(value: string): this;
    setDesc(value: string): this;
    addText(build: (control: TextControl) => void): this;
    addToggle(build: (control: ToggleControl) => void): this;
    addDropdown(build: (control: DropdownControl) => void): this;
    addButton(build: (control: ButtonControl) => void): this;
  }

  export class Notice {
    constructor(message: string, duration?: number);
  }
}
