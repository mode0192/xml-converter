import { memo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Edit, GripVertical, Plus, X } from "lucide-react";
import { toast } from "sonner";

interface XmlEntry {
  package: string;
  activities: string[];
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
  isGrouped?: boolean;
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
  duplicateFields,
  isGrouped = false
}: EntryItemProps) => {
  const [newActivity, setNewActivity] = useState("");

  const handleAddActivity = () => {
    if (!editingEntry || editingEntry.index !== index) {
      return;
    }
    
    if (!newActivity.trim()) {
      toast.error("Activity name cannot be empty");
      return;
    }
    
    if (editingEntry.entry.activities.includes(newActivity)) {
      toast.error("This activity already exists");
      return;
    }
    
    const updatedEntry = {
      ...editingEntry.entry,
      activities: [...editingEntry.entry.activities, newActivity]
    };
    
    setEditingEntry({
      ...editingEntry,
      entry: updatedEntry
    });
    setNewActivity("");
    toast.success("Activity added");
  };

  const handleRemoveActivity = (activityToRemove: string) => {
    if (!editingEntry) return;
    
    if (editingEntry.entry.activities.length === 1) {
      toast.error("Cannot remove the last activity");
      return;
    }
    
    setEditingEntry({
      ...editingEntry,
      entry: {
        ...editingEntry.entry,
        activities: editingEntry.entry.activities.filter(a => a !== activityToRemove)
      }
    });
    toast.success("Activity removed");
  };

  return (
    <div
      className={`flex items-start gap-3 p-4 ${isGrouped ? '' : 'rounded-lg border'} ${isGrouped ? '' : 'bg-secondary/20'} ${
        !isGrouped && isDuplicate 
          ? 'border-red-500 border-2' 
          : !isGrouped && entry.type === 'manual' 
          ? 'border-blue-600' 
          : !isGrouped && entry.type === 'newXml' 
          ? 'border-green-500/50' 
          : !isGrouped ? '' : ''
      }`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <div className="font-medium">
            {entry.drawable}
          </div>
          <div className="flex items-center gap-2">
            {isDuplicate && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 dark:text-red-400">
                Duplication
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
            {entry.activities.length > 1 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400">
                Multi-Activity
              </span>
            )}
            {isDuplicate && duplicateFields?.groupNumber && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-white dark:bg-white/20 text-foreground font-semibold border border-border">
                #{duplicateFields.groupNumber}
              </span>
            )}
          </div>
        </div>
        <div className="text-sm text-muted-foreground mt-1 truncate">
          📦 {entry.package}
        </div>
        <div className="text-sm text-muted-foreground flex items-start gap-1">
          <span className="shrink-0">🎯</span>
          <div className="flex-1">
            {entry.activities.map((activity, idx) => (
              <div key={idx} className="truncate">
                {activity}
              </div>
            ))}
          </div>
        </div>
        {entry.activities.length > 1 && (
          <div className="text-xs text-muted-foreground mt-1">
            ({entry.activities.length} activities)
          </div>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Dialog open={editDialogOpen && editingEntry?.index === index} onOpenChange={(open) => {
          setEditDialogOpen(open);
          if (!open) {
            setEditingEntry(null);
            setNewActivity("");
          }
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
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Entry</DialogTitle>
            </DialogHeader>
            {editingEntry && (
              <div className="space-y-4 pt-4">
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
                  <Label>Activities ({editingEntry.entry.activities.length})</Label>
                  <div className="space-y-2">
                    {editingEntry.entry.activities.map((activity, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Input
                          value={activity}
                          onChange={(e) => {
                            const updatedActivities = [...editingEntry.entry.activities];
                            updatedActivities[idx] = e.target.value;
                            setEditingEntry({
                              ...editingEntry,
                              entry: { ...editingEntry.entry, activities: updatedActivities }
                            });
                          }}
                        />
                        <Button
                          onClick={() => handleRemoveActivity(activity)}
                          variant="ghost"
                          size="icon"
                          disabled={editingEntry.entry.activities.length === 1}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex items-center gap-2 pt-2">
                    <Input
                      value={newActivity}
                      onChange={(e) => setNewActivity(e.target.value)}
                      placeholder="Add new activity..."
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddActivity();
                        }
                      }}
                    />
                    <Button
                      onClick={handleAddActivity}
                      variant="outline"
                      size="icon"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <Button 
                  onClick={() => {
                    if (!editingEntry) return;
                    
                    // Auto-add any typed activity before saving
                    let finalEntry = editingEntry.entry;
                    if (newActivity.trim()) {
                      if (!finalEntry.activities.includes(newActivity.trim())) {
                        finalEntry = {
                          ...finalEntry,
                          activities: [...finalEntry.activities, newActivity.trim()]
                        };
                      }
                    }
                    
                    if (finalEntry.package && finalEntry.drawable && finalEntry.activities.length > 0) {
                      const hasEmptyActivity = finalEntry.activities.some(a => !a.trim());
                      if (hasEmptyActivity) {
                        toast.error("All activities must have a name");
                        return;
                      }
                      onUpdate(editingEntry.index, finalEntry);
                      setEditDialogOpen(false);
                      setEditingEntry(null);
                      setNewActivity("");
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
        {dragHandleProps && (
          <div 
            {...dragHandleProps} 
            className={`p-2 ${isDragDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-grab active:cursor-grabbing'}`}
          >
            <GripVertical className="h-5 w-5 text-muted-foreground" />
          </div>
        )}
      </div>
    </div>
  );
});

EntryItem.displayName = "EntryItem";