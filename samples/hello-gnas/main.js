const { Plugin, ItemView, PluginSettingTab, Setting, Notice } = require("gnas");

const DEFAULTS = { name: "bạn", opened: 0 };

class HelloView extends ItemView {
  constructor(plugin) {
    super();
    this.plugin = plugin;
  }

  getViewType() {
    return "hello-gnas";
  }

  getDisplayText() {
    return "Trang xin chào";
  }

  async onOpen() {
    this.plugin.data.opened += 1;
    await this.plugin.saveData(this.plugin.data);
    const card = document.createElement("div");
    card.className = "hello-gnas-card";
    const title = document.createElement("h2");
    title.textContent = `Xin chào ${this.plugin.data.name}!`;
    const note = document.createElement("p");
    note.textContent = `Bạn đã mở trang này ${this.plugin.data.opened} lần trên thiết bị này.`;
    card.append(title, note);
    this.containerEl.append(card);
  }
}

class HelloSettings extends PluginSettingTab {
  display() {
    new Setting(this.containerEl)
      .setName("Tên của bạn")
      .setDesc("Dùng trong lời chào")
      .addText((text) =>
        text.setValue(this.plugin.data.name).onChange(async (value) => {
          this.plugin.data.name = value;
          await this.plugin.saveData(this.plugin.data);
        }),
      );
  }
}

module.exports = class HelloGnas extends Plugin {
  async onload() {
    this.data = Object.assign({}, DEFAULTS, await this.loadData());
    this.registerView("hello-gnas", () => new HelloView(this));
    this.addSettingTab(new HelloSettings(this.app, this));
    this.addCommand({
      id: "greet",
      name: "Chào tôi",
      callback: () => new Notice(`Xin chào ${this.data.name}!`),
    });
    this.addCommand({
      id: "open",
      name: "Mở trang xin chào",
      callback: () => this.app.workspace.openView("hello-gnas"),
    });
  }
};
