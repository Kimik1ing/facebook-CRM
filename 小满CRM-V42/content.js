(() => {
  // V44：无外部号码库，优化国际号码识别、有效性检查及 WhatsApp 回退
  if (window.__XIAOMAN_V44__) return;
  window.__XIAOMAN_V44__ = true;

  try {
    for (let i = 43; i >= 30; i--) {
      delete window["__XIAOMAN_V" + i + "__"];
    }
  } catch {}

  const sleep = ms => new Promise(resolve =>
    setTimeout(resolve, Math.max(50, Math.round(ms * 0.78)))
  );

  const $ = (s, r = document) => r?.querySelector(s);
  const $$ = (s, r = document) => [...(r?.querySelectorAll(s) || [])];
  const text = v => String(v ?? "").trim();
  const digits = v => String(v || "").replace(/\D/g, "");
  const root = id => $(`[data-paas-field="${id}"]`);

  // ---------- 文字标准化 ----------

  function normalizeFancyText(value) {
    return String(value || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function isWhatsAppText(value) {
    return normalizeFancyText(value).includes("whatsapp");
  }

  const F = {
    source: "origin_list",
    channel: "103697491980400",
    operator: "103698311694225",
    product: "103694112116501",
    country: "country_region",
    status: "trail_status",
    date: "103698770273350",
    company: "name",
    nickname: "customers.0.name",
    email: "customers.0.email",
    remark: "customers.0.remark",
    social: "customers.0.contact",
    phone: "customers.0.tel_list"
  };

  function visible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 &&
      s.display !== "none" &&
      s.visibility !== "hidden" &&
      s.opacity !== "0";
  }

  async function waitFor(check, timeout = 1800, interval = 90) {
    const start = Date.now();

    while (Date.now() - start < timeout) {
      try {
        const result = check();
        if (result) return result;
      } catch {}

      await sleep(interval);
    }

    return null;
  }

  function dispatchClick(el) {
    if (!el || !el.isConnected) return false;

    try {
      el.scrollIntoView({
        block: "center",
        inline: "nearest"
      });
    } catch {}

    const r = el.getBoundingClientRect();

    const opts = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: r.left + r.width / 2,
      clientY: r.top + r.height / 2
    };

    try {
      el.dispatchEvent(new PointerEvent("pointerdown", {
        ...opts,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true
      }));

      el.dispatchEvent(new PointerEvent("pointerup", {
        ...opts,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true
      }));
    } catch {}

    el.dispatchEvent(new MouseEvent("mousedown", opts));
    el.dispatchEvent(new MouseEvent("mouseup", opts));
    el.dispatchEvent(new MouseEvent("click", opts));

    return true;
  }

  async function setReactValue(el, value, force = false) {
    if (!el || value === undefined || value === null || value === "") {
      return { ok: false, reason: "无输入内容或输入框" };
    }

    if (!(el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement)) {
      return { ok: false, reason: "不是普通输入框" };
    }

    if (!force && text(el.value)) {
      return { ok: true, existing: true };
    }

    const proto = el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;

    const setter = Object.getOwnPropertyDescriptor(
      proto, "value"
    )?.set;

    if (!setter) {
      return { ok: false, reason: "无法取得输入框 setter" };
    }

    const target = String(value);

    for (let i = 0; i < 3; i++) {
      if (!el.isConnected) {
        return { ok: false, reason: "输入框已被页面替换" };
      }

      const old = el.value;

      el.focus();
      setter.call(el, target);

      if (el._valueTracker) {
        el._valueTracker.setValue(old);
      }

      el.dispatchEvent(new InputEvent("input", {
        bubbles: true,
        composed: true,
        inputType: "insertText",
        data: target
      }));

      el.dispatchEvent(new Event("change", {
        bubbles: true,
        composed: true
      }));

      await sleep(130);

      if (el.isConnected && el.value === target) {
        return { ok: true };
      }

      await sleep(150);
    }

    return {
      ok: false,
      reason: "页面重新渲染后输入值消失"
    };
  }

  async function fillInput(id, selector, value, label, logs) {
    if (value === undefined || value === null || value === "") {
      logs.push(label + "：未识别，跳过");
      return;
    }

    let r = root(id);
    let el = $(selector, r);

    if (!el) {
      logs.push(label + "：未找到输入框");
      return;
    }

    if (text(el.value)) {
      logs.push(label + "：已有内容，保留");
      return;
    }

    const result = await setReactValue(el, value);

    r = root(id);
    el = $(selector, r);

    logs.push(
      result.ok && el && el.value === String(value)
        ? label + "：成功"
        : label + "：失败 - " + (result.reason || "值未保留")
    );
  }

  // ---------- 通用下拉框 ----------

  const OPTION_SELECTORS = [
    ".okki-select-item-option",
    ".okki-select-tree-title",
    ".ant-select-item-option",
    "[role='option']"
  ];

  function getDropdownOptions() {
    const result = [];

    for (const selector of OPTION_SELECTORS) {
      for (const el of $$(selector)) {
        if (visible(el) && !result.includes(el)) {
          result.push(el);
        }
      }
    }

    return result;
  }

  function optionText(el) {
    return text(
      el?.innerText ||
      el?.textContent ||
      el?.getAttribute("title")
    );
  }

  function findDropdownTrigger(r) {
    if (!r) return null;

    return (
      $(".okki-select-selector", r) ||
      $(".okki-select-selection", r) ||
      $(".okki-select-selection-search", r) ||
      r
    );
  }

  function findActiveSearchInput(r) {
    if (r) {
      const local = $$("input", r).find(el =>
        visible(el) && !el.disabled
      );

      if (local) return local;
    }

    return $$("input").find(el => {
      if (!visible(el) || el.disabled) return false;

      return !!el.closest(
        ".okki-select-dropdown, .ant-select-dropdown, " +
        ".okki-select-tree-dropdown, .okki-select-dropdown-menu"
      );
    }) || null;
  }

  async function openDropdown(r) {
    const trigger = findDropdownTrigger(r);
    if (!trigger) return false;

    dispatchClick(trigger);
    await sleep(260);

    return !!(
      getDropdownOptions().length ||
      findActiveSearchInput(r)
    );
  }

  async function findOption(value, timeout = 1800) {
    const target = text(value);

    return await waitFor(() =>
      getDropdownOptions().find(el =>
        optionText(el) === target
      ) || null,
      timeout,
      90
    );
  }

  function selectedItems(id) {
    const r = root(id);
    if (!r) return [];

    return $$(".okki-select-selection-item", r).filter(visible);
  }

  function selectedText(id) {
    const r = root(id);
    if (!r) return "";

    const items = selectedItems(id);

    if (items.length) {
      return text(items.map(optionText).join(" "));
    }

    const selection = $(
      ".okki-select-selection-item, .okki-select-selection",
      r
    );

    return text(selection?.innerText);
  }

  async function selectSingle(id, value, label, logs) {
    if (!value) {
      logs.push(label + "：没有设置");
      return;
    }

    for (let attempt = 1; attempt <= 3; attempt++) {
      const r = root(id);

      if (!r) {
        logs.push(label + "：字段不存在");
        return;
      }

      if (selectedText(id) === text(value)) {
        logs.push(label + "：已选中");
        return;
      }

      await openDropdown(r);

      const search = findActiveSearchInput(root(id));

      if (search) {
        await setReactValue(search, value, true);
        await sleep(220);
      }

      const option = await findOption(value);

      if (!option) {
        await sleep(280);
        continue;
      }

      dispatchClick(option);
      await sleep(300);

      if (await waitFor(
        () => selectedText(id) === text(value),
        1600,
        100
      )) {
        logs.push(label + "：成功");
        return;
      }
    }

    logs.push(label + "：重试3次仍未验证成功");
  }

  async function selectMulti(id, value, label, logs) {
    if (!value) {
      logs.push(label + "：没有设置");
      return;
    }

    const isSelected = () =>
      selectedItems(id).some(el =>
        optionText(el) === text(value)
      );

    if (isSelected()) {
      logs.push(label + "：已选中");
      return;
    }

    for (let attempt = 1; attempt <= 3; attempt++) {
      const r = root(id);
      if (!r) break;

      await openDropdown(r);

      const search = findActiveSearchInput(root(id));

      if (search) {
        await setReactValue(search, value, true);
        await sleep(220);
      }

      const option = await findOption(value);

      if (!option) {
        await sleep(280);
        continue;
      }

      dispatchClick(option);
      await sleep(300);

      if (await waitFor(isSelected, 1500, 100)) {
        logs.push(label + "：成功");
        return;
      }
    }

    logs.push(label + "：重试后仍未验证成功");
  }

  // ---------- 树形下拉框 ----------

  function findTreeNode(value, allowSuffix = false) {
    const nodes = $$(".okki-select-tree-treenode").filter(visible);

    for (const node of nodes) {
      const titleEl = $(".okki-select-tree-title", node);
      const title = text(titleEl?.textContent);

      if (
        title === value ||
        (allowSuffix && (
          title.startsWith(value + "(") ||
          title.startsWith(value + "（")
        ))
      ) {
        return node;
      }
    }

    return null;
  }

  async function selectTree(
    id,
    value,
    label,
    logs,
    allowSuffix = false
  ) {
    if (!value) {
      logs.push(label + "：没有可靠信息，跳过");
      return;
    }

    for (let attempt = 1; attempt <= 3; attempt++) {
      const r = root(id);

      if (!r) {
        logs.push(label + "：字段不存在");
        return;
      }

      const current = selectedText(id);

      if (
        current === value ||
        current.startsWith(value + "（") ||
        current.startsWith(value + "(")
      ) {
        logs.push(label + "：已选中（" + value + "）");
        return;
      }

      await openDropdown(r);

      const search = findActiveSearchInput(root(id));

      if (search) {
        await setReactValue(search, value, true);
        await sleep(250);
      }

      const node = await waitFor(
        () => findTreeNode(value, allowSuffix),
        1700,
        90
      );

      if (!node) {
        await sleep(250);
        continue;
      }

      const target =
        $(".okki-select-tree-node-content-wrapper", node) ||
        $(".okki-select-tree-title", node) ||
        node;

      dispatchClick(target);
      await sleep(300);

      const selected = await waitFor(() => {
        const t = selectedText(id);

        return t === value ||
          t.startsWith(value + "（") ||
          t.startsWith(value + "(");
      }, 1600, 100);

      if (selected) {
        logs.push(label + "：成功（" + value + "）");
        return;
      }
    }

    logs.push(label + "：重试3次仍未选中（" + value + "）");
  }

  // ---------- 客户来源专用树形多选 ----------

  function getSourceSelectedValues() {
    const r = root(F.source);
    if (!r) return [];

    return $$(".okki-select-selection-overflow-item", r)
      .filter(el => !el.classList.contains(
        "okki-select-selection-overflow-item-suffix"
      ))
      .map(el => {
        const label = $(
          ".okki-select-selection-item-content", el
        );

        return text(label?.textContent || el.textContent);
      })
      .filter(Boolean);
  }

  function getSourceNode(value) {
    const r = root(F.source);
    if (!r) return null;

    return $$(".okki-select-tree-treenode", document)
      .filter(visible)
      .find(node => {
        const title = $(".okki-select-tree-title", node);

        return node.closest(
          ".okki-select-tree-dropdown, .okki-select-dropdown"
        ) &&
        text(title?.textContent) === text(value);
      }) || null;
  }

  function isSourceChecked(node) {
    if (!node) return false;

    const checkbox = $(".okki-select-tree-checkbox", node);
    if (!checkbox) return false;

    return (
      checkbox.classList.contains(
        "okki-select-tree-checkbox-checked"
      ) ||
      checkbox.getAttribute("aria-checked") === "true" ||
      checkbox.querySelector("input:checked") !== null
    );
  }

  async function selectSource(value, logs) {
    const target = text(value);

    if (!target) {
      logs.push("客户来源：没有设置，跳过");
      return;
    }

    const r = root(F.source);

    if (!r) {
      logs.push("客户来源：字段不存在");
      return;
    }

    if (getSourceSelectedValues().includes(target)) {
      logs.push("客户来源：已选中（" + target + "）");
      return;
    }

    const trigger = $(".okki-select-selector", r);

    if (!trigger) {
      logs.push("客户来源：未找到下拉框");
      return;
    }

    dispatchClick(trigger);

    const node = await waitFor(
      () => getSourceNode(target),
      1800,
      80
    );

    if (!node) {
      logs.push("客户来源：未找到选项（" + target + "）");
      return;
    }

    if (isSourceChecked(node)) {
      logs.push("客户来源：选项已勾选");
      return;
    }

    const checkbox = $(".okki-select-tree-checkbox", node);

    if (!checkbox) {
      logs.push("客户来源：未找到复选框");
      return;
    }

    dispatchClick(checkbox);

    const confirmed = await waitFor(
      () => getSourceSelectedValues().includes(target),
      1200,
      80
    );

    if (confirmed) {
      logs.push("客户来源：成功（" + target + "）");
      return;
    }

    const updatedNode = getSourceNode(target);

    if (isSourceChecked(updatedNode)) {
      logs.push("客户来源：已勾选（" + target + "）");
      return;
    }

    logs.push(
      "客户来源：已尝试勾选，但页面未确认状态（" +
      target + "）"
    );
  }

  // ---------- 全球国家及电话区号 ----------

  // ISO国家代码、国家中文名称、国际电话区号
  const COUNTRY_DATA = [
    ["AF","阿富汗","93"],["AL","阿尔巴尼亚","355"],
    ["DZ","阿尔及利亚","213"],["AD","安道尔","376"],
    ["AO","安哥拉","244"],["AG","安提瓜和巴布达","1268"],
    ["AR","阿根廷","54"],["AM","亚美尼亚","374"],
    ["AU","澳大利亚","61"],["AT","奥地利","43"],
    ["AZ","阿塞拜疆","994"],["BS","巴哈马","1242"],
    ["BH","巴林","973"],["BD","孟加拉国","880"],
    ["BB","巴巴多斯","1246"],["BY","白俄罗斯","375"],
    ["BE","比利时","32"],["BZ","伯利兹","501"],
    ["BJ","贝宁","229"],["BT","不丹","975"],
    ["BO","玻利维亚","591"],["BA","波黑","387"],
    ["BW","博茨瓦纳","267"],["BR","巴西","55"],
    ["BN","文莱","673"],["BG","保加利亚","359"],
    ["BF","布基纳法索","226"],["BI","布隆迪","257"],
    ["KH","柬埔寨","855"],["CM","喀麦隆","237"],
    ["CA","加拿大","1"],["CV","佛得角","238"],
    ["CF","中非共和国","236"],["TD","乍得","235"],
    ["CL","智利","56"],["CN","中国","86"],
    ["CO","哥伦比亚","57"],["KM","科摩罗","269"],
    ["CG","刚果共和国","242"],["CD","刚果民主共和国","243"],
    ["CR","哥斯达黎加","506"],["CI","科特迪瓦","225"],
    ["HR","克罗地亚","385"],["CU","古巴","53"],
    ["CY","塞浦路斯","357"],["CZ","捷克","420"],
    ["DK","丹麦","45"],["DJ","吉布提","253"],
    ["DM","多米尼克","1767"],["DO","多米尼加","1809"],
    ["EC","厄瓜多尔","593"],["EG","埃及","20"],
    ["SV","萨尔瓦多","503"],["GQ","赤道几内亚","240"],
    ["ER","厄立特里亚","291"],["EE","爱沙尼亚","372"],
    ["ET","埃塞俄比亚","251"],["FJ","斐济","679"],
    ["FI","芬兰","358"],["FR","法国","33"],
    ["GA","加蓬","241"],["GM","冈比亚","220"],
    ["GE","格鲁吉亚","995"],["DE","德国","49"],
    ["GH","加纳","233"],["GR","希腊","30"],
    ["GD","格林纳达","1473"],["GT","危地马拉","502"],
    ["GN","几内亚","224"],["GW","几内亚比绍","245"],
    ["GY","圭亚那","592"],["HT","海地","509"],
    ["HN","洪都拉斯","504"],["HU","匈牙利","36"],
    ["IS","冰岛","354"],["IN","印度","91"],
    ["ID","印度尼西亚","62"],["IR","伊朗","98"],
    ["IQ","伊拉克","964"],["IE","爱尔兰","353"],
    ["IL","以色列","972"],["IT","意大利","39"],
    ["JM","牙买加","1876"],["JP","日本","81"],
    ["JO","约旦","962"],["KZ","哈萨克斯坦","7"],
    ["KE","肯尼亚","254"],["KW","科威特","965"],
    ["KG","吉尔吉斯斯坦","996"],["LA","老挝","856"],
    ["LV","拉脱维亚","371"],["LB","黎巴嫩","961"],
    ["LS","莱索托","266"],["LR","利比里亚","231"],
    ["LY","利比亚","218"],["LI","列支敦士登","423"],
    ["LT","立陶宛","370"],["LU","卢森堡","352"],
    ["MG","马达加斯加","261"],["MW","马拉维","265"],
    ["MY","马来西亚","60"],["MV","马尔代夫","960"],
    ["ML","马里","223"],["MT","马耳他","356"],
    ["MR","毛里塔尼亚","222"],["MU","毛里求斯","230"],
    ["MX","墨西哥","52"],["MD","摩尔多瓦","373"],
    ["MC","摩纳哥","377"],["MN","蒙古","976"],
    ["ME","黑山","382"],["MA","摩洛哥","212"],
    ["MZ","莫桑比克","258"],["MM","缅甸","95"],
    ["NA","纳米比亚","264"],["NP","尼泊尔","977"],
    ["NL","荷兰","31"],["NZ","新西兰","64"],
    ["NI","尼加拉瓜","505"],["NE","尼日尔","227"],
    ["NG","尼日利亚","234"],["NO","挪威","47"],
    ["OM","阿曼","968"],["PK","巴基斯坦","92"],
    ["PA","巴拿马","507"],["PG","巴布亚新几内亚","675"],
    ["PY","巴拉圭","595"],["PE","秘鲁","51"],
    ["PH","菲律宾","63"],["PL","波兰","48"],
    ["PT","葡萄牙","351"],["QA","卡塔尔","974"],
    ["RO","罗马尼亚","40"],["RU","俄罗斯","7"],
    ["RW","卢旺达","250"],["SA","沙特阿拉伯","966"],
    ["SN","塞内加尔","221"],["RS","塞尔维亚","381"],
    ["SC","塞舌尔","248"],["SL","塞拉利昂","232"],
    ["SG","新加坡","65"],["SK","斯洛伐克","421"],
    ["SI","斯洛文尼亚","386"],["SO","索马里","252"],
    ["ZA","南非","27"],["KR","韩国","82"],
    ["ES","西班牙","34"],["LK","斯里兰卡","94"],
    ["SD","苏丹","249"],["SR","苏里南","597"],
    ["SE","瑞典","46"],["CH","瑞士","41"],
    ["SY","叙利亚","963"],["TW","中国台湾","886"],
    ["TJ","塔吉克斯坦","992"],["TZ","坦桑尼亚","255"],
    ["TH","泰国","66"],["TG","多哥","228"],
    ["TT","特立尼达和多巴哥","1868"],["TN","突尼斯","216"],
    ["TR","土耳其","90"],["TM","土库曼斯坦","993"],
    ["UG","乌干达","256"],["UA","乌克兰","380"],
    ["AE","阿联酋","971"],["GB","英国","44"],
    ["US","美国","1"],["UY","乌拉圭","598"],
    ["UZ","乌兹别克斯坦","998"],["VE","委内瑞拉","58"],
    ["VN","越南","84"],["YE","也门","967"],
    ["ZM","赞比亚","260"],["ZW","津巴布韦","263"],
    ["PS","巴勒斯坦","970"],["XK","科索沃","383"],
    ["PR","波多黎各","1787"]
  ];

  const COUNTRY_ALIASES = {
    "usa": "美国",
    "united states": "美国",
    "united states of america": "美国",
    "uk": "英国",
    "united kingdom": "英国",
    "great britain": "英国",
    "south korea": "韩国",
    "republic of korea": "韩国",
    "north korea": "朝鲜",
    "russia": "俄罗斯",
    "russian federation": "俄罗斯",
    "ivory coast": "科特迪瓦",
    "cote d ivoire": "科特迪瓦",
    "czech republic": "捷克",
    "czechia": "捷克",
    "uae": "阿联酋",
    "united arab emirates": "阿联酋",
    "drc": "刚果民主共和国",
    "democratic republic of the congo": "刚果民主共和国",
    "republic of the congo": "刚果共和国",
    "congo": "刚果共和国",
    "hong kong": "中国香港",
    "hong kong sar": "中国香港",
    "taiwan": "中国台湾",
    "macao": "中国澳门",
    "macau": "中国澳门",
    "turkiye": "土耳其",
    "turkey": "土耳其",
    "iran": "伊朗",
    "viet nam": "越南",
    "gambia": "冈比亚",
    "guinea": "几内亚",
    "mexico": "墨西哥",
    "brazil": "巴西",
    "colombia": "哥伦比亚",
    "chile": "智利",
    "peru": "秘鲁",
    "argentina": "阿根廷",
    "gabon": "加蓬",
    "spain": "西班牙",
    "portugal": "葡萄牙",
    "france": "法国",
    "germany": "德国",
    "canada": "加拿大",
    "india": "印度",
    "egypt": "埃及",
    "south africa": "南非",
    "australia": "澳大利亚",
    "new zealand": "新西兰"
  };

  function getCountryName(value) {
    const v = text(value);
    if (!v) return "";

    const lower = v.toLowerCase();

    if (COUNTRY_ALIASES[lower]) {
      return COUNTRY_ALIASES[lower];
    }

    const byCode = COUNTRY_DATA.find(
      item => item[0].toLowerCase() === lower
    );

    if (byCode) return byCode[1];

    const byChinese = COUNTRY_DATA.find(
      item => item[1] === v
    );

    if (byChinese) return byChinese[1];

    return "";
  }

  // ---------- 电话号码标准化 ----------

  function normalizePhone(value) {
    let raw = String(value || "");

    // 全角数字转半角
    raw = raw.replace(/[０-９]/g, ch =>
      String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)
    );

    // 统一特殊空格
    raw = raw.replace(/[\u00A0\u2000-\u200B\u202F\u3000]/g, " ");

    raw = raw.trim();

    // 处理国际拨号前缀
    raw = raw.replace(/^00/, "+");

    // 只保留开头的 + 和数字
    const international = raw.startsWith("+");
    const number = digits(raw);

    if (!number) return null;

    return {
      raw,
      number,
      international
    };
  }

  // ---------- +1 加拿大号码区号 ----------

  const CANADIAN_AREA_CODES = new Set([
    "204","226","236","249","250","257","263","289",
    "306","343","354","365","367","368","382","387",
    "403","416","418","428","431","437","438","450",
    "468","474","506","514","519","548","579","581",
    "584","587","604","613","639","647","672","683",
    "705","709","742","753","778","780","782","807",
    "819","825","867","873","879","902","905"
  ]);

  const NANP_AREA_CODES = new Set([
    "201","202","203","205","206","207","208","209",
    "210","212","213","214","215","216","217","218",
    "219","224","225","228","229","231","234","239",
    "240","248","251","252","253","254","256","260",
    "262","267","269","270","272","276","281","301",
    "302","303","304","305","307","308","309","310",
    "312","313","314","315","316","317","318","319",
    "320","321","323","325","330","331","332","334",
    "336","337","339","340","341","346","347","351",
    "352","360","361","364","380","385","386","401",
    "402","404","405","406","407","408","409","410",
    "412","413","414","415","417","419","423","424",
    "425","430","432","434","435","440","442","443",
    "445","447","458","463","469","470","475","478",
    "479","480","484","501","502","503","504","505",
    "507","508","509","510","512","513","515","516",
    "517","518","520","530","531","534","539","540",
    "541","551","559","561","562","563","564","567",
    "570","571","573","574","575","580","585","586",
    "601","602","603","605","606","607","608","609",
    "610","612","614","615","616","617","618","619",
    "620","623","626","628","629","630","631","636",
    "641","646","650","651","657","659","660","661",
    "662","667","669","678","680","681","682","701",
    "702","703","704","706","707","708","712","713",
    "714","715","716","717","718","719","720","724",
    "725","727","731","732","734","737","740","743",
    "747","754","757","760","762","763","765","769",
    "770","772","773","774","775","779","781","785",
    "786","801","802","803","804","805","806","808",
    "810","812","813","814","815","816","817","818",
    "828","830","831","832","843","845","847","848",
    "850","856","857","858","859","860","862","863",
    "864","865","870","872","878","901","903","904",
    "906","907","908","909","910","912","913","914",
    "915","916","917","918","919","920","925","928",
    "929","930","931","934","936","937","938","940",
    "941","947","949","951","952","954","956","959",
    "970","971","972","973","978","979","980","984",
    "985","989"
  ]);

  // ---------- 国家代码和号码解析 ----------

  const INTERNATIONAL_PREFIXES = [
    ["1242","巴哈马"],["1246","巴巴多斯"],
    ["1264","安圭拉"],["1268","安提瓜和巴布达"],
    ["1284","英属维尔京群岛"],["1340","美属维尔京群岛"],
    ["1345","开曼群岛"],["1441","百慕大"],
    ["1473","格林纳达"],["1649","特克斯和凯科斯群岛"],
    ["1664","蒙特塞拉特"],["1670","北马里亚纳群岛"],
    ["1671","关岛"],["1684","美属萨摩亚"],
    ["1721","圣马丁"],["1758","圣卢西亚"],
    ["1767","多米尼克"],["1784","圣文森特和格林纳丁斯"],
    ["1787","波多黎各"],["1809","多米尼加"],
    ["1829","多米尼加"],["1849","多米尼加"],
    ["1868","特立尼达和多巴哥"],["1869","圣基茨和尼维斯"],
    ["1876","牙买加"],["1939","波多黎各"],
    ["599","库拉索"],["590","瓜德罗普"],
    ["596","马提尼克"],["594","法属圭亚那"],
    ["262","留尼汪"],["358","芬兰"],
    ["971","阿联酋"],["966","沙特阿拉伯"],
    ["886","中国台湾"],["852","中国香港"],
    ["853","中国澳门"],["975","不丹"],
    ["994","阿塞拜疆"],["995","格鲁吉亚"],
    ["996","吉尔吉斯斯坦"],["998","乌兹别克斯坦"],
    ["993","土库曼斯坦"],["992","塔吉克斯坦"],
    ["998","乌兹别克斯坦"]
  ];

  function getCountryFromInternational(number, countryHint = "") {
    if (!number) return "";

    // +1：美国、加拿大及加勒比地区共用区号
    if (number.startsWith("1") && number.length >= 11) {
      const area = number.slice(1, 4);

      if (CANADIAN_AREA_CODES.has(area)) return "加拿大";

      const hint = getCountryName(countryHint);

      if (hint === "加拿大" && CANADIAN_AREA_CODES.has(area)) {
        return "加拿大";
      }

      if (NANP_AREA_CODES.has(area)) return "美国";

      const special = INTERNATIONAL_PREFIXES.find(([code]) =>
        number.startsWith(code)
      );

      if (special) return special[1];

      return hint === "加拿大" ? "加拿大" : "美国";
    }

    // +7：俄罗斯和哈萨克斯坦共用区号
    if (number.startsWith("7")) {
      const next = number.charAt(1);

      if (["6", "7"].includes(next)) return "哈萨克斯坦";

      return "俄罗斯";
    }

    const special = INTERNATIONAL_PREFIXES
      .sort((a, b) => b[0].length - a[0].length)
      .find(([code]) => number.startsWith(code));

    if (special) return special[1];

    const item = COUNTRY_DATA
      .filter(x => x[2] !== "1" && x[2] !== "7")
      .sort((a, b) => b[2].length - a[2].length)
      .find(x => number.startsWith(x[2]));

    return item?.[1] || "";
  }

  function validateNationalNumber(country, local) {
    if (!local) return false;

    const n = digits(local);

    // 所有国家先排除明显不合理的长度
    if (n.length < 5 || n.length > 14) return false;

    const rules = {
      "美国": n.length === 10 && /^[2-9]/.test(n[0]) &&
        /^[2-9]/.test(n[3]),
      "加拿大": n.length === 10 && /^[2-9]/.test(n[0]) &&
        /^[2-9]/.test(n[3]),
      "墨西哥": n.length === 10,
      "巴西": n.length === 10 || n.length === 11,
      "中国": n.length === 11 && /^1/.test(n),
      "印度": n.length === 10 && /^[6-9]/.test(n),
      "英国": n.length >= 10 && n.length <= 11,
      "法国": n.length === 9,
      "德国": n.length >= 7 && n.length <= 12,
      "西班牙": n.length === 9,
      "葡萄牙": n.length === 9,
      "澳大利亚": n.length === 9,
      "新西兰": n.length >= 8 && n.length <= 10,
      "日本": n.length >= 9 && n.length <= 10,
      "韩国": n.length >= 9 && n.length <= 10,
      "阿根廷": n.length >= 10 && n.length <= 11,
      "哥伦比亚": n.length === 10,
      "智利": n.length >= 9 && n.length <= 10,
      "秘鲁": n.length === 9,
      "厄瓜多尔": n.length === 9,
      "加蓬": n.length === 8,
      "几内亚": n.length >= 8 && n.length <= 9
    };

    if (rules[country] !== undefined) {
      return rules[country];
    }

    return true;
  }

  function parsePhone(value, countryValue) {
    const normalized = normalizePhone(value);

    if (!normalized) return null;

    const number = normalized.number;
    const countryHint = getCountryName(countryValue);

    let country = "";
    let code = "";
    let local = "";

    if (normalized.international) {
      country = getCountryFromInternational(number, countryHint);

      if (!country) return null;

      if (country === "美国" || country === "加拿大") {
        code = "1";
        local = number.slice(1);
      } else if (country === "俄罗斯" || country === "哈萨克斯坦") {
        code = "7";
        local = number.slice(1);
      } else {
        const special = INTERNATIONAL_PREFIXES
          .filter(([c, name]) => name === country)
          .sort((a, b) => b[0].length - a[0].length)
          .find(([c]) => number.startsWith(c));

        if (special) {
          code = special[0];
        } else {
          const item = COUNTRY_DATA
            .filter(x => x[1] === country)
            .sort((a, b) => b[2].length - a[2].length)
            .find(x => number.startsWith(x[2]));

          if (!item) return null;
          code = item[2];
        }

        local = number.slice(code.length);
      }
    } else {
      if (!countryHint) return null;

      country = countryHint;

      const item = COUNTRY_DATA.find(x => x[1] === country);

      if (!item) return null;

      code = item[2];
      local = number;

      // 部分国家本地号码可能带国内长途前缀 0
      if (
        country !== "意大利" &&
        country !== "英国" &&
        country !== "澳大利亚" &&
        country !== "印度"
      ) {
        if (local.startsWith("0")) {
          local = local.replace(/^0+/, "");
        }
      }
    }

    if (!validateNationalNumber(country, local)) {
      return null;
    }

    return {
      code,
      local,
      country,
      full: "+" + code + local
    };
  }

  function getCountryFromPhone(value) {
    const normalized = normalizePhone(value);

    if (!normalized || !normalized.international) return "";

    return getCountryFromInternational(normalized.number);
  }

  // ---------- 国家选择 ----------

  async function selectCountry(value, logs) {
    const country = getCountryName(value);

    if (!country) {
      logs.push("国家地区：无法识别国家，跳过");
      return;
    }

    await selectTree(F.country, country, "国家地区", logs, true);
  }

  // ---------- WhatsApp 社交平台 ----------

  async function fillWhatsApp(value, logs) {
    let r = root(F.social);

    if (!r) {
      logs.push("社交平台：字段不存在");
      return;
    }

    let type = $(".ow-social-item__type", r);

    if (!type) {
      logs.push("社交平台：类型组件不存在");
      return;
    }

    let input = $(".ow-social-item__value input", r);
    const existingValue = text(input?.value);
    const isWhatsApp = isWhatsAppText(type.innerText);

    if (existingValue && !isWhatsApp) {
      logs.push("社交平台：已有其他平台账号，保留原内容");
      return;
    }

    if (!isWhatsApp) {
      let selected = false;

      for (let attempt = 1; attempt <= 3; attempt++) {
        r = root(F.social);
        type = $(".ow-social-item__type", r);

        if (!type) break;

        await openDropdown(type);

        const search = findActiveSearchInput(type);

        if (search) {
          await setReactValue(search, "WhatsApp", true);
          await sleep(200);
        }

        const option = await waitFor(() =>
          getDropdownOptions().find(el =>
            isWhatsAppText(optionText(el))
          ), 1700
        );

        if (!option) continue;

        dispatchClick(option);
        await sleep(300);

        if (isWhatsAppText(
          $(".ow-social-item__type", root(F.social))?.innerText || ""
        )) {
          selected = true;
          break;
        }
      }

      if (!selected) {
        logs.push("社交平台：选择 WhatsApp 失败");
        return;
      }
    }

    if (!value) {
      logs.push("社交平台：已选择 WhatsApp；没有号码，未填写账号");
      return;
    }

    input = $(".ow-social-item__value input", root(F.social));

    if (!input) {
      logs.push("WhatsApp：号码输入框不存在");
      return;
    }

    if (text(input.value)) {
      logs.push("WhatsApp：已有账号，保留");
      return;
    }

    // WhatsApp 社交账号保留原始号码中的数字，不改变归属号码
    const number = digits(value);

    if (!number) {
      logs.push("WhatsApp：号码格式无效");
      return;
    }

    const result = await setReactValue(input, number);

    const current = $(".ow-social-item__value input", root(F.social));

    logs.push(
      result.ok && current && digits(current.value) === number
        ? "WhatsApp：号码填写成功"
        : "WhatsApp：号码填写失败"
    );
  }

  // ---------- CRM 联系电话 ----------

  async function fillPhone(value, country, logs) {
    if (!value) {
      logs.push("联系电话：没有号码，跳过");
      return;
    }

    const parsed = parsePhone(value, country);

    if (!parsed) {
      logs.push("联系电话：号码无法通过基本格式检查，跳过");
      return;
    }

    let r = root(F.phone);

    if (!r) {
      logs.push("联系电话：字段不存在");
      return;
    }

    let rows = $$(".ow-tel-item", r);

    let row = rows.find(el => {
      const input = $('input[placeholder="电话号码"]', el);
      return input && !text(input.value);
    });

    if (!row) {
      const add = $(".ow-tel-item__opt", r);

      if (add) {
        dispatchClick(add);
        await sleep(300);
      }

      r = root(F.phone);
      rows = $$(".ow-tel-item", r);
      row = rows[rows.length - 1];
    }

    if (!row) {
      logs.push("联系电话：无法创建号码行");
      return;
    }

    let phoneInput = $('input[placeholder="电话号码"]', row);

    if (!phoneInput) {
      logs.push("联系电话：电话号码输入框不存在");
      return;
    }

    if (text(phoneInput.value)) {
      logs.push("联系电话：已有号码，保留");
      return;
    }

    const type = $(".ow-tel-item__type", row);

    if (!type) {
      logs.push("联系电话：区号组件不存在");
      return;
    }

    let codeSelected = false;

    for (let attempt = 1; attempt <= 3; attempt++) {
      await openDropdown(type);

      const search = findActiveSearchInput(type);

      if (search) {
        await setReactValue(search, parsed.code, true);
        await sleep(220);
      }

      const option = await waitFor(() =>
        getDropdownOptions().find(el => {
          const t = optionText(el);
          const normalized = t.replace(/\s/g, "");

          // 优先精确匹配区号，避免 +1 匹配到 +1242 等其他区号
          return (
            normalized.includes("+" + parsed.code) &&
            (
              normalized.includes(parsed.country) ||
              new RegExp(
                "\\+" + parsed.code + "(?:[^0-9]|$)"
              ).test(normalized)
            )
          );
        }), 1700
      );

      if (!option) continue;

      dispatchClick(option);
      await sleep(300);

      const selectedTextNow = text(
        $(".ow-tel-item__type", row)?.innerText
      );

      if (
        selectedTextNow.includes("+" + parsed.code) ||
        selectedTextNow.includes(parsed.country)
      ) {
        codeSelected = true;
        break;
      }
    }

    if (!codeSelected) {
      logs.push("联系电话：区号选择失败（+" + parsed.code + "）");
      return;
    }

    // 页面可能在选区号后重新渲染，重新定位输入框
    r = root(F.phone);
    rows = $$(".ow-tel-item", r);

    row = rows.find(el => {
      const typeText = text($(".ow-tel-item__type", el)?.innerText);
      return typeText.includes("+" + parsed.code) ||
        typeText.includes(parsed.country);
    }) || rows[rows.length - 1];

    phoneInput = row
      ? $('input[placeholder="电话号码"]', row)
      : null;

    if (!phoneInput) {
      logs.push("联系电话：选择区号后未找到号码输入框");
      return;
    }

    const result = await setReactValue(phoneInput, parsed.local);

    r = root(F.phone);
    rows = $$(".ow-tel-item", r);

    const current = rows
      .map(el => $('input[placeholder="电话号码"]', el))
      .find(el => el && digits(el.value) === parsed.local);

    logs.push(
      result.ok && current
        ? "联系电话：成功（+" + parsed.code + " " + parsed.local + "）"
        : "联系电话：填写失败"
    );
  }

  // ---------- 日期 ----------

  function getToday() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
  }

  function getDateDropdown() {
    return $$(".okki-picker-dropdown")
      .filter(visible)
      .pop() || null;
  }

  function getDateInput() {
    return $("input", root(F.date));
  }

  async function fillDate(logs) {
    const today = getToday();

    for (let attempt = 1; attempt <= 3; attempt++) {
      const r = root(F.date);
      let input = getDateInput();

      if (!r || !input) {
        logs.push("客户创建时间：输入框不存在");
        return;
      }

      if (text(input.value)) {
        logs.push(
          "客户创建时间：已有日期，保留（" +
          text(input.value) + "）"
        );
        return;
      }

      const clickArea = $(".okki-picker-input", r) || input;
      dispatchClick(clickArea);

      const dropdown = await waitFor(
        () => getDateDropdown(),
        1800
      );

      if (!dropdown) continue;

      const cell = await waitFor(() => {
        const current = getDateDropdown();
        if (!current) return null;

        return $$(".okki-picker-cell", current)
          .filter(visible)
          .find(el =>
            el.getAttribute("title") === today &&
            el.classList.contains("okki-picker-cell-in-view")
          );
      }, 1300);

      if (cell) {
        dispatchClick(
          $(".okki-picker-cell-inner", cell) || cell
        );
      } else {
        const todayButton = $(".okki-picker-today-btn", dropdown);

        if (!todayButton || !visible(todayButton)) continue;

        dispatchClick(todayButton);
      }

      await waitFor(() => !getDateDropdown(), 1300);

      const confirmed = await waitFor(() => {
        const current = getDateInput();

        if (!current) return null;

        return current.value === today ||
          current.getAttribute("title") === today
          ? today
          : null;
      }, 1600, 90);

      if (confirmed) {
        logs.push("客户创建时间：成功（" + today + "）");
        return;
      }

      await sleep(300);
    }

    logs.push("客户创建时间：重试3次仍未验证成功");
  }

  // ---------- 主流程 ----------

  async function fillCRM(data, settings) {
    const logs = [];

    if (!root(F.company)) {
      return {
        success: false,
        error: "未检测到小满 CRM 客户表单，请打开新增客户页面后再试。"
      };
    }

    await fillInput(
      F.company, "input.okki-input",
      data.company || data.name, "公司名称", logs
    );

    await fillInput(
      F.nickname, "input.okki-input",
      data.name, "联系人昵称", logs
    );

    await fillInput(
      F.email, "input.okki-input",
      data.email, "邮箱", logs
    );

    await fillInput(
      F.remark, "textarea.okki-input",
      data.raw, "联系人备注", logs
    );

    await selectSource(settings.customerSource, logs);

    await selectSingle(
      F.channel, settings.platformChannel, "平台渠道", logs
    );

    await selectSingle(
      F.operator, settings.operator, "运营人员", logs
    );

    await selectMulti(
      F.product, settings.inquiryProduct, "询盘产品", logs
    );

    // ---------- 电话号码优先级 ----------

    const fallbackCountry = getCountryName(data.country) || "";

    // 优先根据国际号码本身识别国家
    const phoneCountry =
      getCountryFromPhone(data.phone) || fallbackCountry;

    const whatsappCountry =
      getCountryFromPhone(data.whatsapp) || fallbackCountry;

    // 分别解析两个号码
    const phoneParsed = parsePhone(
      data.phone,
      phoneCountry
    );

    const whatsappParsed = parsePhone(
      data.whatsapp,
      whatsappCountry
    );

    let selectedPhone = "";
    let detectedCountry = "";

    // 第一优先级：phone 通过基本格式检查
    if (phoneParsed) {
      selectedPhone = data.phone;
      detectedCountry = phoneParsed.country;
      logs.push("联系电话来源：使用有效 phone");
    }
    // 第二优先级：phone 不可用，回退 WhatsApp
    else if (whatsappParsed) {
      selectedPhone = data.whatsapp;
      detectedCountry = whatsappParsed.country;
      logs.push("联系电话来源：phone 无效，回退 WhatsApp");
    }
    // 两个号码均无法识别
    else {
      detectedCountry = fallbackCountry;
      logs.push("联系电话来源：两个号码均无法可靠识别");
    }

    // 国家地区跟随最终采用的联系电话
    await selectCountry(detectedCountry, logs);

    await selectSingle(
      F.status, "待跟进", "客户阶段", logs
    );

    await fillDate(logs);

    // WhatsApp 社交账号始终使用原始 WhatsApp 号码
    await fillWhatsApp(data.whatsapp, logs);

    // CRM 电话号码使用最终选中的号码
    await fillPhone(
      selectedPhone,
      detectedCountry,
      logs
    );

    return {
      success: true,
      logs
    };
  }

  // ---------- 消息监听 ----------

  if (!chrome?.runtime?.onMessage) {
    console.error("[小满CRM V44] Chrome 消息接口不可用");
    return;
  }

  chrome.runtime.onMessage.addListener((
    message,
    sender,
    sendResponse
  ) => {
    const type = message?.type || message?.action;

    if (type !== "FILL_CRM") return false;

    fillCRM(
      message.data || {},
      message.settings || {}
    )
      .then(sendResponse)
      .catch(error => {
        console.error("[小满CRM V44] 填写异常：", error);

        sendResponse({
          success: false,
          error: error?.message || String(error)
        });
      });

    return true;
  });

  console.log("[小满CRM V44] content.js 已加载，消息监听已注册");
})();