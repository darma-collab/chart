import { useEffect, useState, type ReactNode } from "react";
import {
  BookmarkPlus,
  FolderPlus,
  Globe,
  LayoutTemplate,
  Pencil,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { describeConfig, type Project, type Template } from "@/lib/model";
import { cn } from "@/lib/utils";

const fieldLabel = "text-xs font-medium text-muted-foreground mb-1.5 block";

/* ---------- generic dialogs ---------- */

export const PromptDialog = ({
  open,
  title,
  label,
  initial,
  confirmText,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  label: string;
  initial: string;
  confirmText: string;
  onClose: () => void;
  onSubmit: (value: string) => void;
}) => {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    if (open) setValue(initial);
  }, [open, initial]);
  const submit = () => {
    if (!value.trim()) return;
    onSubmit(value.trim());
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div>
          <Label className={fieldLabel}>{label}</Label>
          <Input autoFocus value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!value.trim()}>{confirmText}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const ConfirmDialog = ({
  open,
  title,
  message,
  confirmText,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmText: string;
  onClose: () => void;
  onConfirm: () => void;
}) => (
  <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{message}</DialogDescription>
      </DialogHeader>
      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button
          variant="destructive"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmText}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

/* ---------- template dialogs ---------- */

export interface SaveTemplateOptions {
  name: string;
  includeValues: boolean;
  allProjects: boolean;
}

export const SaveTemplateDialog = ({
  open,
  initialName,
  projectName,
  onClose,
  onSave,
}: {
  open: boolean;
  initialName: string;
  projectName: string;
  onClose: () => void;
  onSave: (o: SaveTemplateOptions) => void;
}) => {
  const [name, setName] = useState(initialName);
  const [includeValues, setIncludeValues] = useState(false);
  const [allProjects, setAllProjects] = useState(false);
  useEffect(() => {
    if (open) {
      setName(initialName);
      setIncludeValues(false);
      setAllProjects(false);
    }
  }, [open, initialName]);
  const submit = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), includeValues, allProjects });
    onClose();
  };
  const row = (label: string, hint: string, checked: boolean, set: (v: boolean) => void) => (
    <div className="flex items-center justify-between gap-4">
      <div>
        <Label className="text-sm font-medium text-foreground">{label}</Label>
        <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={set} />
    </div>
  );
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Save as template</DialogTitle>
          <DialogDescription>
            Saves the chart type, title, labels, dataset names, colors and trend settings so you can reuse it in any chart.
          </DialogDescription>
        </DialogHeader>
        <div>
          <Label className={fieldLabel}>Template name</Label>
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
        </div>
        <div className="space-y-4">
          {row("Include current values", "Off: numbers start at 0 in new charts", includeValues, setIncludeValues)}
          {row(
            "Available in all projects",
            allProjects ? "Every project can use it" : `Only in “${projectName}”`,
            allProjects,
            setAllProjects,
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={!name.trim()}>Save template</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const TemplatesDialog = ({
  open,
  project,
  templates,
  onClose,
  onApply,
  onRename,
  onDelete,
  onToggleScope,
}: {
  open: boolean;
  project: Project;
  templates: Template[];
  onClose: () => void;
  onApply: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onToggleScope: (id: string) => void;
}) => {
  const [renaming, setRenaming] = useState<Template | null>(null);
  const [deleting, setDeleting] = useState<Template | null>(null);
  const [applying, setApplying] = useState<Template | null>(null);
  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Templates</DialogTitle>
            <DialogDescription>
              Templates available in “{project.name}”. Templates marked “All projects” are shared by every project.
            </DialogDescription>
          </DialogHeader>
          {templates.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <LayoutTemplate className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-medium text-foreground">No templates yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Set up a chart the way you like it, then click “Save as template”.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {templates.map((t) => {
                return (
                  <div key={t.id} className="rounded-lg border border-border p-3 flex items-center gap-3">
                    <div className="flex gap-1 shrink-0">
                      {t.config.datasets.slice(0, 4).map((d) => (
                        <span key={d.id} className="w-2 h-8 rounded-sm" style={{ backgroundColor: d.color }} />
                      ))}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-foreground truncate">{t.name}</span>
                        <span className="text-[10px] font-medium text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                          {t.projectId === null ? "All projects" : "This project"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {describeConfig(t.config)}
                        {t.includesValues ? " · with values" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button size="sm" onClick={() => setApplying(t)}>Apply</Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title={t.projectId === null ? "Limit to this project" : "Share with all projects"}
                        onClick={() => onToggleScope(t.id)}
                      >
                        <Globe className={cn("w-4 h-4", t.projectId === null && "text-primary")} />
                      </Button>
                      <Button size="icon" variant="ghost" title="Rename" onClick={() => setRenaming(t)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Delete"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleting(t)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <PromptDialog
        open={!!renaming}
        title="Rename template"
        label="Template name"
        initial={renaming?.name ?? ""}
        confirmText="Rename"
        onClose={() => setRenaming(null)}
        onSubmit={(name) => renaming && onRename(renaming.id, name)}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete template?"
        message={`“${deleting?.name}” will be removed. Charts already made from it are not affected.`}
        confirmText="Delete"
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && onDelete(deleting.id)}
      />
      <ConfirmDialog
        open={!!applying}
        title="Apply template?"
        message={`The chart in “${project.name}” will be replaced by “${applying?.name}”. Save it as a template first if you want to keep it.`}
        confirmText="Replace chart"
        onClose={() => setApplying(null)}
        onConfirm={() => {
          if (applying) onApply(applying.id);
          onClose();
        }}
      />
    </>
  );
};

/* ---------- toolbar ---------- */

export const WorkspaceBar = ({
  projects,
  project,
  templateCount,
  onSelectProject,
  onNewProject,
  onRenameProject,
  onDeleteProject,
  onOpenTemplates,
  onSaveTemplate,
}: {
  projects: Project[];
  project: Project;
  templateCount: number;
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  onRenameProject: () => void;
  onDeleteProject: () => void;
  onOpenTemplates: () => void;
  onSaveTemplate: () => void;
}) => (
  <div className="bg-card rounded-xl border border-border shadow-sm p-4 mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
    <div>
      <Label className={fieldLabel}>Project</Label>
      <div className="flex items-center gap-1">
        <Select value={project.id} onValueChange={onSelectProject}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" title="New project" onClick={onNewProject}>
          <FolderPlus className="w-4 h-4" />
        </Button>
        <Button variant="ghost" size="icon" title="Rename project" onClick={onRenameProject}>
          <Pencil className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title={projects.length > 1 ? "Delete project" : "You need at least one project"}
          disabled={projects.length <= 1}
          onClick={onDeleteProject}
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>

    <div className="flex items-center gap-2 ml-auto">
      <Button variant="outline" onClick={onOpenTemplates} className="gap-2">
        <LayoutTemplate className="w-4 h-4" /> Templates ({templateCount})
      </Button>
      <Button variant="outline" onClick={onSaveTemplate} className="gap-2">
        <BookmarkPlus className="w-4 h-4" /> Save as template
      </Button>
    </div>
  </div>
);
