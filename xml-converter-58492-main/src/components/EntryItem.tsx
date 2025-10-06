import { memo } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Edit, GripVertical } from "lucide-react";
import { toast } from "sonner";

interface XmlEntry {
  package: string;
  activity: string;
  drawable: string;
  type: 'auto' | 'manual' | 'newXml';
}

interface EntryItemProps {
  entry: XmlEntry;
  index: number;
  onDelete: (index: number) => void;
  onUpdate: (index: number, entry: XmlEntry) => void;
  isDragDisabled: boolean;
  dragHandleProps?: any;
  editingEntry: { index: number; entry: XmlEntry } | null;
  setEditingEntry: (value: { index: number; entry: XmlEntry } | null) => void;
  editDialogOpen: boolean;
  setEditDialogOpen: (open: boolean) => void;
  isDuplicate?: boolean;
  duplicateFields?: { package: boolean; activity: boolean; drawable: boolean; groupNumber: number };
}

export const EntryItem = memo(({ 
  entry, 
  index, 
  onDelete, 
  onUpdate, 
  isDragDisabled,
  dragHandleProps,
  editingEntry,
  setEditingEntry,
  editDialogOpen,
  setEditDialogOpen,
  isDuplicate,
  duplicateFields
}: EntryItemProps) => {
  return (
    <div
      className={`flex items-start gap-3 p-4 rounded-lg border bg-secondary/20 ${
        isDuplicate 
          ? 'border-red-500 border-2' 
          : entry.type === 'manual' 
          ? 'border-blue-600' 
          : entry.type === 'newXml' 
          ? 'border-green-500/50' 
          : ''
      }`}
    >
      <div className="flex-1 min-w-0">
        <div className="font-medium flex items-center gap-1">
          {entry.drawable}
          {duplicateFields?.drawable && (
            <span className="inline-block w-2 h-2 rounded-full bg-red-500 flex-shrink-0" title="Drawable is duplicated"></span>
          )}
        </div>
        <div className="text-sm text-muted-foreground mt-1 truncate flex items-center gap-1">
          📦 {entry.package}
          {duplicateFields?.package && (
            <span className="inline-block w-2 h-2 rounded-full bg-red-500 flex-shrink-0" title="Package is duplicated"></span>
          )}
        </div>
        <div className="text-sm text-muted-foreground truncate flex items-center gap-1">
          🎯 {entry.activity}
          {duplicateFields?.activity && (
            <span className="inline-block w-2 h-2 rounded-full bg-red-500 flex-shrink-0" title="Activity is duplicated"></span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <div className="flex items-center gap-2">
          {isDuplicate && duplicateFields?.groupNumber && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-white dark:bg-white/20 text-foreground font-semibold border border-border">
              #{duplicateFields.groupNumber}
            </span>
          )}
          {entry.type === 'newXml' && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-600 dark:text-green-400">
              New XML Entries
            </span>
          )}
          {entry.type === 'manual' && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-600/20 text-blue-600 dark:text-blue-400 font-medium">
              Manual
            </span>
          )}
          {isDuplicate && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 dark:text-red-400">
              Duplication
            </span>
          )}
        </div>
        <Dialog open={editDialogOpen && editingEntry?.index === index} onOpenChange={(open) => {
          setEditDialogOpen(open);
          if (!open) setEditingEntry(null);
        }}>
          <DialogTrigger asChild>
            <Button
              onClick={() => setEditingEntry({ index, entry: { ...entry } })}
              variant="ghost"
              size="icon"
            >
              <Edit className="h-4 w-4" />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Entry</DialogTitle>
            </DialogHeader>
            {editingEntry && (
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Package Name</Label>
                  <Input
                    value={editingEntry.entry.package}
                    onChange={(e) => setEditingEntry({ 
                      ...editingEntry, 
                      entry: { ...editingEntry.entry, package: e.target.value } 
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Activity Name</Label>
                  <Input
                    value={editingEntry.entry.activity}
                    onChange={(e) => setEditingEntry({ 
                      ...editingEntry, 
                      entry: { ...editingEntry.entry, activity: e.target.value } 
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Drawable Name</Label>
                  <Input
                    value={editingEntry.entry.drawable}
                    onChange={(e) => setEditingEntry({ 
                      ...editingEntry, 
                      entry: { ...editingEntry.entry, drawable: e.target.value } 
                    })}
                  />
                </div>
                <Button 
                  onClick={() => {
                    if (editingEntry.entry.package && editingEntry.entry.activity && editingEntry.entry.drawable) {
                      onUpdate(editingEntry.index, editingEntry.entry);
                      setEditDialogOpen(false);
                      setEditingEntry(null);
                    } else {
                      toast.error("All fields are required");
                    }
                  }}
                  className="w-full"
                >
                  Save Changes
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
        <Button
          onClick={() => onDelete(index)}
          variant="ghost"
          size="icon"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
        {!isDragDisabled && dragHandleProps && (
          <div {...dragHandleProps} className="cursor-grab active:cursor-grabbing p-2">
            <GripVertical className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
      </div>
    </div>
  );
});

EntryItem.displayName = "EntryItem";
