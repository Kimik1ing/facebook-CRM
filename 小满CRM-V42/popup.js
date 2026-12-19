
let OPTIONS = {
  customerSource: [
    "Facebook","Instagram","Google","Tiktok","YouTube","ChatGPT",
    "社媒自然流","阿里巴巴","独立站","自主开发","客户介绍",
    "视频号","展会","其他"
  ],
  platformChannel: [
    "FB钻桩一","FB钻桩二","FB发电一","FB发电二","FB工程一",
    "FB工程二","FB工程三","FB房屋一","INS钻桩一","INS钻桩二",
    "INS发电一","INS发电二","INS工程一","INS工程二","INS工程三",
    "INS房屋一","谷歌工程一","谷歌钻桩一","阿里聚拓",
    "GPT工程一","GPT钻桩一","GPT发电一","FB自然一","INS自然一",
    "TK自然一","YT自然一","视频号自然一","网站","客户介绍",
    "自主开发","展会","TK工程二","TK工程一","TK钻桩一",
    "TK发电一","TK自然一","TK发电一","抖音","快手","小红书","其他"
  ],
  operator: [
    "张开元","时鑫","孙艳鑫","韩梦銮","黄青波","庞志扬",
    "李文佳","王廷","苏嘉琦","张旭","张凌霄","无"
  ],
  inquiryProduct: [
    "叉车","越野叉车","柴油叉车","电动叉车","堆高车","叉装车",
    "蜘蛛吊","汽车吊","随车吊","发电机组","气动钻机","液压钻机",
    "电动钻机","钻机","勘探钻机","气举反循环钻机",
    "全液压绳索取芯钻机","柴油打井机","车载钻机",
    "小型挖掘机","中型挖掘机","大型挖掘机","轮式挖掘机",
    "水平定向钻机","光伏打桩机","飞臂","吊臂","双翼拓展房",
    "集装箱房","太空舱","叉车尾吊","两头忙(反铲)",
    "护栏打桩机","压路机","伸缩臂装载机","装载机","推土机",
    "剪叉式升降平台","滑移装载机","割草机","其他"
  ]
};

const IDS = Object.keys(OPTIONS);
const $ = id => document.getElementById(id);
const statusEl = $("status");

function status(message) {
  if (statusEl) statusEl.textContent = message;
}

// ---------- 花体文字标准化 ----------

function normalizeFancyText(value) {
  let s = String(value ?? "");

  const special = {
    "ℎ":"h","ℋ":"H","ℌ":"H","ℍ":"H",
    "ℐ":"I","ℑ":"I","ℒ":"L","ℓ":"l",
    "℘":"P","ℛ":"R","ℜ":"R","ℝ":"R",
    "ℯ":"e","ℰ":"E","ℱ":"F","ℳ":"M",
    "ℴ":"o","ℇ":"E","Å":"A"
  };

  s = [...s].map(ch => special[ch] || ch).join("");

  const ranges = [
    [0x1D400,0x1D419,0x41],[0x1D41A,0x1D433,0x61],
    [0x1D434,0x1D44D,0x41],[0x1D44E,0x1D467,0x61],
    [0x1D468,0x1D481,0x41],[0x1D482,0x1D49B,0x61],
    [0x1D4D0,0x1D4E9,0x41],[0x1D4EA,0x1D503,0x61],
    [0x1D504,0x1D51D,0x41],[0x1D51E,0x1D537,0x61],
    [0x1D538,0x1D551,0x41],[0x1D552,0x1D56B,0x61],
    [0x1D5A0,0x1D5B9,0x41],[0x1D5BA,0x1D5D3,0x61],
    [0x1D5D4,0x1D5ED,0x41],[0x1D5EE,0x1D607,0x61],
    [0x1D608,0x1D621,0x41],[0x1D622,0x1D63B,0x61],
    [0x1D670,0x1D689,0x41],[0x1D68A,0x1D6A3,0x61]
  ];

  s = [...s].map(ch => {
    const cp = ch.codePointAt(0);

    for (const [start,end,base] of ranges) {
      if (cp >= start && cp <= end) {
        return String.fromCharCode(base + cp - start);
      }
    }

    return ch;
  }).join("");

  return s.normalize("NFKC")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

function normalizeLabel(value) {
  return normalizeFancyText(value)
    .replace(/[()[\]{}]/g, " ")
    .replace(/[：:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getCurrentSettings() {
  const settings = {};
  IDS.forEach(id => {
    settings[id] = $(id)?.value || "";
  });
  return settings;
}

async function saveSettings() {
  const settings = getCurrentSettings();
  await chrome.storage.local.set({ settings });
  return settings;
}

async function loadSettings() {
  const saved = await chrome.storage.local.get([
    "settings", "leadData", "optionLists"
  ]);

  if (saved.optionLists && typeof saved.optionLists === "object") {
    for (const id of IDS) {
      const list = saved.optionLists[id];
      if (Array.isArray(list)) {
        OPTIONS[id] = [...new Set(list.map(v => String(v).trim()).filter(Boolean))];
      }
    }
  }

  IDS.forEach(id => {
    const select = $(id);
    if (!select) return;
    renderSelect(id, saved.settings?.[id] || "");
    const editor = $(id + "OptionsEditor");
    if (editor) editor.value = OPTIONS[id].join("\n");
  });

  if (saved.leadData?.raw !== undefined && $("rawForm")) {
    $("rawForm").value = saved.leadData.raw;
    status("已恢复上次的询盘内容和四项设置。");
  } else {
    status("四项设置已载入，请粘贴询盘内容。");
  }
}

function renderSelect(id, selectedValue = "", keyword = "") {
  const select = $(id);
  if (!select) return;
  select.innerHTML = "";

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "请选择";
  select.appendChild(placeholder);

  OPTIONS[id]
    .filter(value => value.toLowerCase().includes(String(keyword).toLowerCase()))
    .forEach(value => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });

  if ([...select.options].some(option => option.value === selectedValue)) {
    select.value = selectedValue;
  }
}

async function saveOptionLists() {
  const next = {};
  for (const id of IDS) {
    const editor = $(id + "OptionsEditor");
    const values = String(editor?.value || "")
      .split(/\r?\n/)
      .map(value => value.trim())
      .filter(Boolean);
    next[id] = [...new Set(values)];
  }

  const oldSettings = getCurrentSettings();
  OPTIONS = next;
  const settings = {};
  for (const id of IDS) {
    settings[id] = OPTIONS[id].includes(oldSettings[id]) ? oldSettings[id] : "";
    renderSelect(id, settings[id], $(id + "Search")?.value || "");
  }

  await chrome.storage.local.set({ optionLists: OPTIONS, settings });
  status("四组选项已保存。新增、修改和删除已生效。");
}

function bindSettingAutoSave() {
  IDS.forEach(id => {
    $(id)?.addEventListener("change", async () => {
      try {
        await saveSettings();
        status("设置已自动保存。");
      } catch (error) {
        status("设置保存失败：" + error.message);
      }
    });
  });
}

function bindSearch() {
  const searchMap = {
    customerSourceSearch: "customerSource",
    platformChannelSearch: "platformChannel",
    operatorSearch: "operator",
    inquiryProductSearch: "inquiryProduct"
  };

  Object.entries(searchMap).forEach(([searchId, selectId]) => {
    const search = $(searchId);
    const select = $(selectId);
    if (!search || !select) return;

    search.addEventListener("input", () => {
      renderSelect(selectId, select.value, search.value.trim());
    });
  });

  $("saveOptions")?.addEventListener("click", async () => {
    const button = $("saveOptions");
    try {
      if (button) button.disabled = true;
      await saveOptionLists();
    } catch (error) {
      status("选项保存失败：" + (error?.message || String(error)));
    } finally {
      if (button) button.disabled = false;
    }
  });
}

// ---------- 询盘字段识别 ----------

function parseForm(raw) {
  const originalRaw = String(raw ?? "");
  const recognitionText = originalRaw.replace(/\r\n?/g, "\n");

  const originalLines = recognitionText.split("\n").map(line =>
    line.replace(/\*\*/g, "")
      .replace(/^[\s*•-]+|[\s*]+$/g, "")
      .trim()
  );

  const data = {
    raw: originalRaw,
    name: "",
    company: "",
    email: "",
    whatsapp: "",
    phone: "",
    country: "",
    message: "",
    product: ""
  };

  const rules = [
    {
      key: "name",
      re: /^(full\s*name|name|contact\s*name|姓名|联系人姓名|联系人昵称)$/i
    },
    {
      key: "company",
      re: /^(company\s*name|company|business\s*name|organization|公司名称|公司)$/i
    },
    {
      key: "email",
      re: /^(e-?mail|email\s*address|邮箱|电子邮箱)$/i
    },
    {
      key: "whatsapp",
      re: /whatsapp/i
    },
    {
      key: "phone",
      re: /^(phone\s*number|phone|telephone|mobile\s*(?:number)?|tel(?:ephone)?\s*number|联系电话|电话号码|电话)$/i
    },
    {
      key: "country",
      re: /^(country|country\/region|国家|国家地区|pais)$/i
    },
    {
      key: "message",
      re: /^(message|comment|留言|询盘内容)$/i
    }
  ];

  function matchRule(label) {
    const normalized = normalizeLabel(label);
    return rules.find(rule => rule.re.test(normalized));
  }

  // 严格提取电话号码：
  // 1. 优先识别 + 或 00 开头的国际号码。
  // 2. 普通数字仅在 WhatsApp/Phone 字段答案中识别。
  // 3. 拒绝包含 sqft、月份等字母单位的内容。
  // 4. 拒绝 2000-3000 这种数字范围。
  function extractPhone(value) {
    const source = String(value || "")
      .replace(/\*\*/g, "")
      .replace(/^\s+|\s+$/g, "");

    if (!source) return "";

    if (/[a-z]/i.test(source)) return "";

    const cleaned = source.replace(/^[\s"'`]+|[\s"'`]+$/g, "");

    if (/^\d{3,5}\s*[-–—]\s*\d{3,5}$/.test(cleaned)) {
      return "";
    }

    if (!/^(?:\+|00)?[\d\s().-]+$/.test(cleaned)) {
      return "";
    }

    const count = digitsOnly(cleaned).length;

    if (count < 7 || count > 16) return "";

    return cleaned;
  }

  function digitsOnly(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function isInternationalPhone(value) {
    const v = String(value || "").trim();
    return v.startsWith("+") || v.startsWith("00");
  }

  function assignWhatsApp(candidate) {
    if (!candidate) return;

    if (
      !data.whatsapp ||
      (!isInternationalPhone(data.whatsapp) &&
       isInternationalPhone(candidate))
    ) {
      data.whatsapp = candidate;
    }
  }

  function extractEmail(value) {
    return (
      String(value || "").match(
        /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
      ) || [""]
    )[0];
  }

  // 逐行识别字段。
  for (let i = 0; i < originalLines.length; i++) {
    const line = originalLines[i];
    if (!line) continue;

    const colonIndex = Math.max(
      line.indexOf(":"),
      line.indexOf("：")
    );

    let label = line;
    let inlineValue = "";

    if (colonIndex >= 0) {
      label = line.slice(0, colonIndex).trim();
      inlineValue = line.slice(colonIndex + 1).trim();
    }

    const rule = matchRule(label);
    if (!rule) continue;

    if (data[rule.key] && rule.key !== "whatsapp") continue;

    if (inlineValue) {
      if (rule.key === "email") {
        data.email = extractEmail(inlineValue);
      } else if (rule.key === "whatsapp") {
        assignWhatsApp(extractPhone(inlineValue));
      } else if (rule.key === "phone") {
        data.phone = extractPhone(inlineValue);
      } else {
        data[rule.key] = inlineValue;
      }
      continue;
    }

    for (let j = i + 1; j < originalLines.length; j++) {
      const nextLine = originalLines[j];
      if (!nextLine) continue;

      if (matchRule(nextLine)) break;

      if (rule.key === "whatsapp") {
        const phone = extractPhone(nextLine);

        if (phone) {
          assignWhatsApp(phone);

          if (isInternationalPhone(phone)) break;
        }

        continue;
      }

      if (rule.key === "phone") {
        const phone = extractPhone(nextLine);

        if (phone) {
          data.phone = phone;
          break;
        }

        continue;
      }

      if (rule.key === "email") {
        const email = extractEmail(nextLine);

        if (email) {
          data.email = email;
          break;
        }

        continue;
      }

      data[rule.key] = nextLine;
      break;
    }
  }

  if (!data.email) {
    data.email = extractEmail(recognitionText);
  }

  // 备用 WhatsApp 标题识别。
  if (!data.whatsapp) {
    const index = originalLines.findIndex(line =>
      normalizeLabel(line).includes("whatsapp")
    );

    if (index >= 0) {
      for (let i = index + 1; i < originalLines.length; i++) {
        if (matchRule(originalLines[i])) break;

        const phone = extractPhone(originalLines[i]);

        if (phone) {
          assignWhatsApp(phone);
          if (isInternationalPhone(phone)) break;
        }
      }
    }
  }

  // 备用 Phone number 识别。
  if (!data.phone) {
    const index = originalLines.findIndex(line =>
      /^(phone\s*number|phone|telephone|mobile\s*(?:number)?)$/.test(
        normalizeLabel(line)
      )
    );

    if (index >= 0) {
      for (let i = index + 1; i < originalLines.length; i++) {
        if (matchRule(originalLines[i])) break;

        const phone = extractPhone(originalLines[i]);

        if (phone) {
          data.phone = phone;
          break;
        }
      }
    }
  }

  const productText = normalizeFancyText(recognitionText);

  if (/双翼|expandable|expandable house|modular house/i.test(productText)) {
    data.product = "双翼拓展房";
  }

  return data;
}

async function sendToTab(message) {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (!tab?.id) {
    throw new Error("无法获取当前标签页");
  }

  try {
    return await chrome.tabs.sendMessage(tab.id, message);
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });

    return await chrome.tabs.sendMessage(tab.id, message);
  }
}

async function savePastedForm() {
  const raw = $("rawForm")?.value ?? "";

  if (!raw.trim()) {
    throw new Error("请先粘贴原始询盘表单");
  }

  const data = parseForm(raw);

  data.raw = raw;
  data.rawSource = "manual_paste";

  await chrome.storage.local.set({ leadData: data });
  return data;
}

function showParsed(data) {
  status(
    "询盘识别结果：\n\n" +
    "公司名称：" + (data.company || "未识别") + "\n" +
    "联系人昵称：" + (data.name || "未识别") + "\n" +
    "邮箱：" + (data.email || "未识别") + "\n" +
    "WhatsApp：" + (data.whatsapp || "未识别") + "\n" +
    "联系电话：" + (data.phone || "未识别") + "\n" +
    "国家：" + (data.country || "未识别") + "\n" +
    "产品：" + (data.product || "请在上方选择") + "\n\n" +
    "原始表单：已保存"
  );
}

$("fill")?.addEventListener("click", async () => {
  const button = $("fill");

  try {
    if (button) button.disabled = true;

    status("正在读取询盘和设置……");

    const data = await savePastedForm();

    showParsed(data);

    const saved = await chrome.storage.local.get("settings");
    const settings = saved.settings || getCurrentSettings();

    const product =
      settings.inquiryProduct || data.product || "";

    const finalSettings = {
      ...settings,
      inquiryProduct: product
    };

    const result = await sendToTab({
      type: "FILL_CRM",
      data,
      settings: finalSettings
    });

    if (!result?.success) {
      throw new Error(result?.error || "填写失败");
    }

    status(
      "询盘识别及 CRM 填写结果：\n\n" +
      "公司名称：" + (data.company || "未识别") + "\n" +
      "联系人昵称：" + (data.name || "未识别") + "\n" +
      "邮箱：" + (data.email || "未识别") + "\n" +
      "WhatsApp：" + (data.whatsapp || "未识别") + "\n" +
      "联系电话：" + (data.phone || "未识别") + "\n\n" +
      (result.logs || []).join("\n") +
      "\n\n请检查页面结果后手动保存。"
    );
  } catch (error) {
    status("填写失败：" + (error?.message || String(error)));
  } finally {
    if (button) button.disabled = false;
  }
});

$("clear")?.addEventListener("click", async () => {
  if ($("rawForm")) $("rawForm").value = "";

  await chrome.storage.local.remove("leadData");

  status("询盘内容已清空，四项设置仍然保留。");
});

(async function init() {
  try {
    await loadSettings();
    bindSettingAutoSave();
    bindSearch();
  } catch (error) {
    status("插件初始化失败：" + (error?.message || String(error)));
  }
})();
