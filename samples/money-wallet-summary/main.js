const { Plugin, ItemView } = require("gnas");

const format = (value, currency) => `${new Intl.NumberFormat("vi-VN").format(value)} ${currency}`;

function element(tag, text, parent) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

class SummaryView extends ItemView {
  constructor(app) {
    super();
    this.app = app;
  }

  getViewType() {
    return "money-wallet-summary";
  }

  getDisplayText() {
    return "Thu chi theo ví";
  }

  async onOpen() {
    const status = element("p", "Đang tải…", this.containerEl);
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const wallets = await this.app.money.getWallets();
    const list = element("div", undefined, this.containerEl);
    list.className = "money-wallet-summary";
    for (const wallet of wallets) {
      const rows = await this.app.money.getTransactions({ walletId: wallet.id, from, to: now.toISOString() });
      const total = (type) => rows.filter((row) => row.type === type).reduce((sum, row) => sum + row.amount, 0);
      const card = element("section", undefined, list);
      element("h3", wallet.name, card);
      element("p", `Số dư: ${format(wallet.balance, wallet.currency)}`, card);
      element("p", `Thu tháng này: ${format(total("income"), wallet.currency)}`, card);
      element("p", `Chi tháng này: ${format(total("expense"), wallet.currency)}`, card);
    }
    status.textContent = wallets.length ? "Số liệu tháng này." : "Chưa có ví nào.";
  }
}

module.exports = class WalletSummary extends Plugin {
  onload() {
    this.registerView("money-wallet-summary", () => new SummaryView(this.app));
    this.addCommand({
      id: "open",
      name: "Mở thu chi theo ví",
      callback: () => this.app.workspace.openView("money-wallet-summary"),
    });
  }
};
