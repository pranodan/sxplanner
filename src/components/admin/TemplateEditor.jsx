import { useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { TEMPLATE_FIELDS, newId } from "@/lib/printTemplate";
import { cn } from "@/lib/utils";

const inputCls = "h-9 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-2.5 text-[12px] outline-none focus:border-primary";
const ALIGNMENTS = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
];

export default function TemplateEditor({ template, onSave, saving }) {
  const [draft, setDraft] = useState(template);

  const patch = (changes) => setDraft((prev) => ({ ...prev, ...changes }));

  const updateSection = (id, changes) =>
    patch({ sections: draft.sections.map((s) => (s.id === id ? { ...s, ...changes } : s)) });

  const moveSection = (index, dir) => {
    const next = [...draft.sections];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    patch({ sections: next });
  };

  const addSection = () =>
    patch({ sections: [...draft.sections, { id: newId("s"), title: "New section", align: "left", blocks: [] }] });

  const addBlock = (sectionId, type) => {
    const block =
      type === "field"
        ? { id: newId("b"), type: "field", key: "patient_name", label: "Name of the patient" }
        : type === "text"
          ? { id: newId("b"), type: "text", text: "Write your note here." }
          : { id: newId("b"), type: "line", label: "Handwriting line" };
    patch({
      sections: draft.sections.map((s) => (s.id === sectionId ? { ...s, blocks: [...s.blocks, block] } : s)),
    });
  };

  const updateBlock = (sectionId, blockId, changes) =>
    patch({
      sections: draft.sections.map((s) =>
        s.id === sectionId ? { ...s, blocks: s.blocks.map((b) => (b.id === blockId ? { ...b, ...changes } : b)) } : s
      ),
    });

  const removeBlock = (sectionId, blockId) =>
    patch({
      sections: draft.sections.map((s) => (s.id === sectionId ? { ...s, blocks: s.blocks.filter((b) => b.id !== blockId) } : s)),
    });

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E2E8F0] bg-card p-3.5">
        <h2 className="font-heading text-sm font-bold">Report header</h2>
        <div className="mt-2 space-y-2">
          <input className={inputCls} value={draft.title || ""} onChange={(e) => patch({ title: e.target.value })} placeholder="Report title" />
          <input className={inputCls} value={draft.subtitle || ""} onChange={(e) => patch({ subtitle: e.target.value })} placeholder="Subtitle / department" />
          <label className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
            <input type="checkbox" checked={draft.showTimestamp !== false} onChange={(e) => patch({ showTimestamp: e.target.checked })} />
            Show the recorded timestamp
          </label>
        </div>
      </div>

      {draft.sections.map((section, index) => (
        <div key={section.id} className="rounded-xl border border-[#E2E8F0] bg-card p-3">
          <div className="flex items-center gap-1.5">
            <input
              className={inputCls}
              value={section.title}
              onChange={(e) => updateSection(section.id, { title: e.target.value })}
              placeholder="Section title"
            />
            <button type="button" onClick={() => moveSection(index, -1)} aria-label="Move section up" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-secondary">
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => moveSection(index, 1)} aria-label="Move section down" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-secondary">
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => patch({ sections: draft.sections.filter((s) => s.id !== section.id) })}
              aria-label="Remove section"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2 flex items-center gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Align</span>
            {ALIGNMENTS.map((a) => (
              <button
                key={a.value}
                type="button"
                onClick={() => updateSection(section.id, { align: a.value })}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[10px] font-semibold",
                  (section.align || "left") === a.value ? "bg-primary text-white" : "bg-secondary text-secondary-foreground"
                )}
              >
                {a.label}
              </button>
            ))}
          </div>

          <div className="mt-2.5 space-y-2">
            {section.blocks.map((block) => (
              <div key={block.id} className="rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
                    {block.type}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBlock(section.id, block.id)}
                    aria-label="Remove block"
                    className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>

                {block.type === "field" ? (
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <select
                      className={inputCls}
                      value={block.key}
                      onChange={(e) => {
                        const field = TEMPLATE_FIELDS.find((f) => f.key === e.target.value);
                        updateBlock(section.id, block.id, { key: e.target.value, label: field?.label || e.target.value });
                      }}
                    >
                      {TEMPLATE_FIELDS.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <input
                      className={inputCls}
                      value={block.label || ""}
                      onChange={(e) => updateBlock(section.id, block.id, { label: e.target.value })}
                      placeholder="Label shown on paper"
                    />
                  </div>
                ) : null}

                {block.type === "text" ? (
                  <textarea
                    className="mt-1.5 min-h-[60px] w-full rounded-[8px] border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] outline-none focus:border-primary"
                    value={block.text || ""}
                    onChange={(e) => updateBlock(section.id, block.id, { text: e.target.value })}
                  />
                ) : null}

                {block.type === "line" ? (
                  <input
                    className={inputCls + " mt-1.5"}
                    value={block.label || ""}
                    onChange={(e) => updateBlock(section.id, block.id, { label: e.target.value })}
                    placeholder="Blank line label"
                  />
                ) : null}
              </div>
            ))}
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              { type: "field", label: "+ Sheet field" },
              { type: "text", label: "+ Text" },
              { type: "line", label: "+ Blank line" },
            ].map((b) => (
              <button
                key={b.type}
                type="button"
                onClick={() => addBlock(section.id, b.type)}
                className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold text-secondary-foreground hover:bg-accent"
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={addSection}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-dashed border-[#CBD5E1] text-[12px] font-semibold text-muted-foreground hover:border-primary hover:text-primary"
      >
        <Plus className="h-3.5 w-3.5" /> Add section
      </button>

      <button
        type="button"
        onClick={() => onSave(draft)}
        disabled={saving}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-white disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save print template
      </button>
    </div>
  );
}