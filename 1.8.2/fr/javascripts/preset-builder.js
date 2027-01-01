// Turn the static preset tabs into a form that writes the preset file.
//
// Steps, options, choices, defaults and labels come from the JSON embedded in
// the page, generated from the application by
// .scripts/dev/generate_docs_widgets.py. That script also runs the functions of
// the first section in Node, to write the presets shown without JavaScript.

// ---- Rendering ----

// A JSON string is a TOML basic string, but for this one character.
function basicString(text) {
  return JSON.stringify(text).replaceAll("\u007f", String.raw`\u007f`);
}

function tomlString(text) {
  // A formula with quotes stays readable in a literal string, as in the docs.
  // eslint-disable-next-line no-control-regex
  if (text.includes('"') && !/['\u0000-\u001f\u007f]/.test(text)) return `'${text}'`;
  return basicString(text);
}

function tomlKey(text) {
  return /^[A-Za-z0-9_-]+$/.test(text) ? text : basicString(text);
}

function tomlValue(value) {
  if (value instanceof Map) {
    const pairs = [...value].map(([key, item]) => `${tomlKey(key)} = ${tomlValue(item)}`);
    return `{ ${pairs.join(", ")} }`;
  }
  if (Array.isArray(value)) {
    const items = value.map(tomlValue);
    if (!(value[0] instanceof Map)) return `[${items.join(", ")}]`;
    const lines = items.map((item) => `  ${item},\n`);
    return `[\n${lines.join("")}]`;
  }
  return typeof value === "string" ? tomlString(value) : String(value);
}

function splitList(text) {
  return [
    ...new Set(
      text
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function answerOf(field, answers) {
  return answers[field.name] ?? field.value;
}

function isAsked(field, answers) {
  return Object.entries(field.when ?? {}).every(
    ([name, value]) => answers[name] === undefined || answers[name] === value,
  );
}

const isBlank = (cell) => cell.trim() === "";

// Each way of writing the rows of a field, as the tables a step takes in the
// file. Two of them write one step per rule, as the application saves them.
const ROW_WRITERS = {
  table: (rows, { option }) => [{ [option]: new Map(rows) }],
  tables: (rows, { option, columns }) => [
    {
      [option]: rows.map((row) => new Map(row.map((cell, index) => [columns[index].option, cell]))),
    },
  ],
  steps: (rows, { columns }) =>
    rows.map((row) => Object.fromEntries(row.map((cell, i) => [columns[i].option, cell]))),
  grouped: (rows) => {
    const byColumn = Map.groupBy(rows, ([column]) => column);
    return [...byColumn].map(([column, group]) => ({
      column,
      mapping: new Map(group.map(([, find, replacement]) => [find, replacement])),
    }));
  },
  sort: (rows) => {
    const by = rows.map(([column]) => column);
    const descending = rows.map(([, direction]) => direction === "true");
    return [descending.includes(true) ? { by, descending } : { by }];
  },
};

// Return the tables a field of rules gives, and whether a cell is missing.
function resolveRows(field, answers) {
  const started = answerOf(field, answers).filter((row) => !row.every(isBlank));
  const rows = started.filter((row) => !row.some(isBlank));
  return {
    tables: rows.length ? ROW_WRITERS[field.write](rows, field) : [],
    isComplete: rows.length > 0 && rows.length === started.length,
  };
}

// Return the tables a step takes in the file, and whether an answer is missing.
function resolveStep(step, answers) {
  const options = {};
  // Rules come last in a step: they complete the options asked before them.
  let rules = { tables: [{}], isComplete: true };
  for (const field of step.fields.filter((item) => isAsked(item, answers))) {
    if (field.kind === "rows") {
      rules = resolveRows(field, answers);
      continue;
    }
    const answer = answerOf(field, answers);
    const value = field.kind === "list" ? splitList(answer) : answer;
    const isEmpty = value.length === 0;
    if (field.required && isEmpty) return { tables: [], isComplete: false };
    if (!isEmpty && value !== field.default) options[field.option] = value;
  }
  return { ...rules, tables: rules.tables.map((table) => ({ ...options, ...table })) };
}

function chosenSteps(model, answers) {
  return model.steps.filter(({ action }) => answers.steps?.includes(action));
}

function renderPreset(model, answers) {
  const name = answers.name?.trim() || model.labels.presetName;
  const lines = ["[meta]", `name = ${tomlString(name)}`];
  for (const field of model.meta) {
    const value = answerOf(field, answers);
    if (value !== field.default) lines.push(`${field.option} = ${tomlValue(value)}`);
  }
  for (const step of chosenSteps(model, answers)) {
    for (const options of resolveStep(step, answers).tables) {
      lines.push("", "[[steps]]", `action = "${step.action}"`);
      for (const [option, value] of Object.entries(options)) {
        lines.push(`${option} = ${tomlValue(value)}`);
      }
    }
  }
  return `${lines.join("\n")}\n`;
}

function renderNotes(model, answers) {
  const { labels } = model;
  const steps = chosenSteps(model, answers);
  const missing = steps.filter((step) => !resolveStep(step, answers).isComplete);
  const notes = [];
  if (missing.length) {
    notes.push(`${labels.incomplete} ${missing.map(({ label }) => label).join(", ")}.`);
  }
  const fill = steps.some(({ action }) => action === "fill_nulls");
  const strategy = answers["fill_nulls.strategy"] ?? "value";
  const isNumber = /^-?\d+([.,]\d+)?$/.test((answers["fill_nulls.value"] ?? "").trim());
  if (fill && strategy === "value" && isNumber) notes.push(labels.numericFill);
  return notes.join(" ");
}

// Name of the file, by the rule the application follows when it saves.
function presetFileName(model, answers) {
  const name = answers.name?.trim() || model.labels.presetName;
  const stem = name
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}_\s]/gu, "")
    .replaceAll(/[\s_]+/g, "_")
    .replaceAll(/^_|_$/g, "");
  return `${stem || "preset"}.toml`;
}

// ---- Code block ----

const TOKENS = /\[\[?\w+\]\]?|'[^'\n]*'|"(?:\\.|[^"\\])*"|[\w-]+/g;

function codeTokenClass(token) {
  if (/^["']/.test(token)) return "s2";
  if (token.startsWith("[")) return "k";
  return token === "true" || token === "false" ? "kc" : "n";
}

// Write into <code>, coloured with the Pygments classes the theme already
// styles. Tokens present before and after the change keep their element.
function writeCode(code, source) {
  const kept = Map.groupBy(code.querySelectorAll("[data-token]"), (el) => el.textContent);
  const parts = [];
  let end = 0;
  for (const { 0: token, index } of source.matchAll(TOKENS)) {
    const gap = source.slice(end, index);
    end = index + token.length;
    const span = kept.get(token)?.shift() ?? document.createElement("span");
    span.className = codeTokenClass(token);
    span.dataset.token = "";
    span.textContent = token;
    parts.push(gap, span);
  }
  // The theme lays out the children of <code> as one grid row each.
  const block = document.createElement("span");
  block.append(...parts, source.slice(end));
  code.replaceChildren(block);
}

// Same, with the tokens gliding to their new place and the new ones fading in.
function morphCode(code, source) {
  const before = new Map();
  for (const token of code.querySelectorAll("[data-token]")) {
    before.set(token, token.getBoundingClientRect());
  }
  writeCode(code, source);
  if (!before.size || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  for (const token of code.querySelectorAll("[data-token]")) {
    const from = before.get(token);
    const to = token.getBoundingClientRect();
    const start = from
      ? { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }
      : { opacity: 0 };
    token.animate([start, {}], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
}

// ---- Form ----

function createElement(tag, properties, ...children) {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

// One control of the group per choice: radios, or checkboxes for several.
function createChoices({ name, label, value, choices }, type = "radio") {
  const options = choices.map((choice) => {
    const text = createElement("span", {}, choice.label);
    if (choice.detail) text.append(createElement("small", {}, choice.detail));
    const input = createElement("input", {
      type,
      name,
      value: choice.value,
      checked: [value].flat().includes(choice.value),
    });
    return createElement("label", {}, input, text);
  });
  return createElement(
    "fieldset",
    {},
    createElement("legend", {}, label),
    createElement("div", { className: "ez-choices" }, ...options),
  );
}

function createCell({ label, choices }, value) {
  const cell = choices
    ? createElement(
        "select",
        {},
        ...choices.map((choice) => createElement("option", { value: choice.value }, choice.label)),
      )
    : createElement("input", { type: "text", spellcheck: false, autocomplete: "off" });
  cell.placeholder = label;
  cell.setAttribute("aria-label", label);
  cell.value = value ?? choices?.[0].value ?? "";
  return cell;
}

function createRow(field, labels, values = []) {
  const remove = createElement("button", { type: "button", textContent: "×" });
  remove.setAttribute("aria-label", labels.remove);
  remove.dataset.remove = "";
  return createElement(
    "div",
    { className: "ez-rows__row" },
    ...field.columns.map((column, index) => createCell(column, values[index])),
    remove,
  );
}

function createField(field, labels) {
  if (field.kind === "choice") return createChoices(field);
  if (field.kind === "flags") return createChoices(field, "checkbox");
  const text = createElement("span", {}, field.label);
  if (field.kind === "switch") {
    const input = createElement("input", { type: "checkbox", name: field.name });
    return createElement("label", { className: "ez-switch" }, text, input);
  }
  if (field.kind === "rows") {
    const add = createElement("button", { type: "button", textContent: labels.add });
    add.dataset.add = "";
    return createElement(
      "fieldset",
      { className: "ez-rows" },
      createElement("legend", {}, field.label),
      createElement("div", {}),
      add,
    );
  }
  const input = createElement("input", {
    type: "text",
    name: field.name,
    placeholder: field.hint ?? "",
    spellcheck: false,
    autocomplete: "off",
  });
  return createElement("label", { className: "ez-text" }, text, input);
}

function checkedValues(form, name) {
  return [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
}

function readField(form, field, element) {
  if (field.kind === "rows") {
    return [...element.querySelectorAll(".ez-rows__row")].map((row) =>
      [...row.querySelectorAll("input, select")].map((cell) => cell.value),
    );
  }
  if (field.kind === "flags") return checkedValues(form, field.name);
  const control = form.elements[field.name];
  return field.kind === "switch" ? control.checked : control.value;
}

function writeField(form, field, element, value, labels) {
  if (field.kind === "rows") {
    const rows = value.length ? value : [[]];
    element
      .querySelector("div")
      .replaceChildren(...rows.map((row) => createRow(field, labels, row)));
  } else if (field.kind === "flags") {
    for (const input of element.querySelectorAll("input")) {
      input.checked = value.includes(input.value);
    }
  } else if (field.kind === "switch") form.elements[field.name].checked = value;
  else form.elements[field.name].value = value;
}

function downloadFile(name, content) {
  const url = URL.createObjectURL(new Blob([content], { type: "application/toml" }));
  createElement("a", { href: url, download: name }).click();
  // The browser reads the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function mountPresetBuilder(builder) {
  // document$ may emit again for a page that is already set up.
  if (builder.querySelector("form")) return;

  const model = JSON.parse(builder.querySelector("script").textContent);
  const { labels } = model;
  const result = builder.querySelector(".ez-generator__result");
  const code = result.querySelector("pre > code");
  const title = result.querySelector(".filename");

  const useCases = createChoices({
    name: "use-case",
    label: labels.useCase,
    value: model.useCases[0].id,
    choices: model.useCases.map(({ id, label, detail }) => ({ value: id, label, detail })),
  });
  useCases.className = "ez-generator__cases";
  const chips = createChoices(
    {
      name: "steps",
      label: labels.steps,
      value: [],
      choices: model.steps.map(({ action, label }) => ({ value: action, label })),
    },
    "checkbox",
  );
  chips.className = "ez-generator__steps";

  const elements = new Map();
  function createGroup(label, fields, properties) {
    for (const field of fields) elements.set(field, createField(field, labels));
    return createElement(
      "details",
      // Same name: the browser keeps a single group open.
      { name: "ez-options", ...properties },
      createElement("summary", {}, label),
      createElement(
        "div",
        { className: "ez-generator__options" },
        ...fields.map((field) => elements.get(field)),
      ),
    );
  }
  const nameField = {
    kind: "text",
    name: "name",
    label: labels.name,
    value: "",
    hint: labels.presetName,
  };
  const metaGroup = createGroup(labels.file, [nameField, ...model.meta], {});
  const stepGroups = new Map(
    model.steps.map((step) => [
      step.action,
      createGroup(step.label, step.fields, { hidden: true }),
    ]),
  );
  const form = createElement(
    "form",
    {},
    useCases,
    chips,
    createElement("div", { className: "ez-generator__groups" }, ...stepGroups.values(), metaGroup),
  );
  const notes = createElement("p", { className: "ez-generator__notes" });
  notes.setAttribute("role", "status");
  const download = createElement("button", {
    type: "button",
    className: "md-button",
    textContent: labels.download,
  });
  result.append(notes, download);

  function readAnswers() {
    const answers = { steps: checkedValues(form, "steps") };
    for (const [field, element] of elements) {
      answers[field.name] = readField(form, field, element);
    }
    return answers;
  }

  function update(write) {
    const answers = readAnswers();
    for (const [field, element] of elements) element.hidden = !isAsked(field, answers);
    for (const [action, group] of stepGroups) {
      group.hidden = !answers.steps.includes(action);
    }
    write(code, renderPreset(model, answers));
    title.textContent = presetFileName(model, answers);
    const text = renderNotes(model, answers);
    // Announced by screen readers, so only touched when it changes.
    if (notes.textContent !== text) notes.textContent = text;
    notes.hidden = !text;
  }

  // Fill the form with the answers of a use case.
  function selectUseCase() {
    const id = form.elements["use-case"].value;
    const { values } = model.useCases.find((useCase) => useCase.id === id);
    for (const input of chips.querySelectorAll("input")) {
      input.checked = values.steps.includes(input.value);
    }
    for (const [field, element] of elements) {
      writeField(form, field, element, values[field.name] ?? field.value, labels);
    }
    const first = model.steps.find(({ action }) => values.steps.includes(action));
    for (const group of [metaGroup, ...stepGroups.values()]) group.open = false;
    if (first) stepGroups.get(first.action).open = true;
  }

  form.addEventListener("input", ({ target }) => {
    if (target.name === "use-case") selectUseCase();
    if (target.name === "steps" && target.checked) stepGroups.get(target.value).open = true;
    update(target.type === "text" ? writeCode : morphCode);
  });
  form.addEventListener("click", ({ target }) => {
    if (!target.matches("[data-add], [data-remove]")) return;
    const element = target.closest("fieldset");
    const [field] = [...elements].find(([, item]) => item === element);
    const rows = element.querySelector("div");
    if ("remove" in target.dataset) target.parentElement.remove();
    if ("add" in target.dataset || !rows.children.length) {
      rows.append(createRow(field, labels));
    }
    // The button that had the focus may be gone.
    rows.lastElementChild.querySelector("input, select").focus();
    update(morphCode);
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  download.addEventListener("click", () => {
    const answers = readAnswers();
    downloadFile(presetFileName(model, answers), renderPreset(model, answers));
  });

  builder.querySelector(".ez-generator__static").hidden = true;
  builder.prepend(form);
  result.hidden = false;
  selectUseCase();
  update(writeCode);
}

document$.subscribe(() => {
  document.querySelectorAll(".ez-generator").forEach(mountPresetBuilder);
});
