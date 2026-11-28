import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

function buildState(fields, initialValues) {
  const next = {};
  fields.forEach((f) => {
    const v = initialValues?.[f.name];
    next[f.name] = v === undefined || v === null ? "" : v;
  });
  return next;
}

export default function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  fields = [],
  initialValues = {},
  onSubmit,
  submitLabel = "Save",
  submitting = false,
}) {
  const [values, setValues] = useState(() => buildState(fields, initialValues));

  useEffect(() => {
    if (open) setValues(buildState(fields, initialValues));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, JSON.stringify(initialValues)]);

  const set = (name, value) => setValues((prev) => ({ ...prev, [name]: value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {};
    fields.forEach((f) => {
      const raw = values[f.name];
      payload[f.name] =
        f.type === "number" ? (raw === "" ? 0 : Number(raw)) : raw;
    });
    onSubmit?.(payload);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.name} className={cn("space-y-1.5", (f.span === 2 || f.type === "textarea") && "sm:col-span-2")}>
                <Label htmlFor={f.name} className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {f.label}
                  {f.required ? <span className="text-rose-500"> *</span> : null}
                </Label>
                {f.type === "textarea" ? (
                  <Textarea
                    id={f.name}
                    value={values[f.name] ?? ""}
                    onChange={(e) => set(f.name, e.target.value)}
                    placeholder={f.placeholder}
                    required={f.required}
                    rows={3}
                  />
                ) : f.type === "select" ? (
                  <Select value={String(values[f.name] ?? "")} onValueChange={(v) => set(f.name, v)}>
                    <SelectTrigger id={f.name}>
                      <SelectValue placeholder={f.placeholder || "Select"} />
                    </SelectTrigger>
                    <SelectContent>
                      {(f.options || []).map((opt) => {
                        const value = typeof opt === "string" ? opt : opt.value;
                        const label = typeof opt === "string" ? opt.replace(/_/g, " ") : opt.label;
                        return (
                          <SelectItem key={value} value={String(value)}>
                            <span className="capitalize">{label}</span>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id={f.name}
                    type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                    value={values[f.name] ?? ""}
                    onChange={(e) => set(f.name, e.target.value)}
                    placeholder={f.placeholder}
                    required={f.required}
                    step={f.type === "number" ? "any" : undefined}
                  />
                )}
                {f.hint ? <p className="text-[11px] text-slate-400">{f.hint}</p> : null}
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="bg-brand hover:bg-brand-soft">
              {submitting ? "Saving…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}