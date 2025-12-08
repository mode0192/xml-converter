// XML Converter with optimized performance
import { useState, useEffect, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Download, 
  Copy, 
  Trash2, 
  RefreshCw, 
  Plus,
  Search,
  ArrowUpAZ,
  ArrowDownAZ,
  RotateCcw,
  X,
  AlertTriangle
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { EntryItem } from "@/components/EntryItem";

interface XmlEntry {
  package: string;
  activities: string[]; // Changed to array to support multiple activities
  drawable: string;
  type: 'auto' | 'manual' | 'newXml';
}

export function XmlConverter() {
  const [inputXml, setInputXml] = useState("");
  const [newXml, setNewXml] = useState("");
  const [outputXml, setOutputXml] = useState("");
  const [entries, setEntries] = useState<XmlEntry[]>([]);
  const [originalOrder, setOriginalOrder] = useState<XmlEntry[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterManual, setFilterManual] = useState(false);
  const [filterNewXml, setFilterNewXml] = useState(false);
  const [filterDuplicates, setFilterDuplicates] = useState(false);
  const [filterMultiActivity, setFilterMultiActivity] = useState(false);
  
  const [packageName, setPackageName] = useState("");
  const [activityName, setActivityName] = useState("");
  const [drawableName, setDrawableName] = useState("");
  const [packageError, setPackageError] = useState(false);
  const [activityError, setActivityError] = useState(false);
  const [drawableError, setDrawableError] = useState(false);
  const [newXmlError, setNewXmlError] = useState(false);

  const clearAllErrors = () => {
    setPackageError(false);
    setActivityError(false);
    setDrawableError(false);
    setNewXmlError(false);
  };
  
  const [editingEntry, setEditingEntry] = useState<{ index: number; entry: XmlEntry } | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [itemsPerPage] = useState(100);
  const [currentPage, setCurrentPage] = useState(1);

  const parseComponentInfo = (componentString: string) => {
    const match = componentString.match(/ComponentInfo\{([^/]+)\/([^}]+)\}/);
    return match ? { package: match[1], activity: match[2] } : null;
  };

  const extractXmlFromText = (text: string) => {
    const resourcesMatch = text.match(/<resources[^>]*>[\s\S]*?<\/resources>/i);
    if (resourcesMatch) return resourcesMatch[0];
    const itemMatches = text.match(/<item[^>]*component="ComponentInfo\{[^}]+\}"[^>]*\/>/gi);
    if (itemMatches && itemMatches.length > 0) 
      return '<resources>\n' + itemMatches.join('\n') + '\n</resources>';
    return text;
  };
  
  // Parse icon/adaptation format - properly handles multiple adaptations per icon
  const parseIconAdaptationFormat = (xmlText: string): Array<{ package: string; activity: string; drawable: string }> => {
    const parsedEntries: Array<{ package: string; activity: string; drawable: string }> = [];
    
    try {
      const cleanedXml = extractXmlFromText(xmlText);
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(cleanedXml, 'text/xml');
      
      if (!xmlDoc.querySelector('parsererror')) {
        const resources = xmlDoc.querySelector('resources');
        if (resources) {
          const children = Array.from(resources.children);
          let currentDrawable: string | null = null;
          
          for (const child of children) {
            if (child.tagName.toLowerCase() === 'icon') {
              currentDrawable = child.getAttribute('drawable') || child.getAttribute('name');
            } else if (child.tagName.toLowerCase() === 'adaptation' && currentDrawable) {
              const packageName = child.getAttribute('packageName');
              const startActivity = child.getAttribute('startActivity');
              
              if (packageName && startActivity) {
                parsedEntries.push({
                  package: packageName,
                  activity: startActivity,
                  drawable: currentDrawable
                });
              }
            }
          }
        }
      }
    } catch (e) {
      // Fallback to regex if XML parsing fails
    }
    
    // Regex fallback - parse in order to handle multiple adaptations per icon
    if (parsedEntries.length === 0) {
      const tagRegex = /<(icon|adaptation)[^>]*(?:drawable|name|packageName)="([^"]*)"[^>]*(?:startActivity="([^"]*)")?[^>]*\/>/gi;
      let currentDrawable: string | null = null;
      let match;
      
      while ((match = tagRegex.exec(xmlText)) !== null) {
        const tagName = match[1].toLowerCase();
        
        if (tagName === 'icon') {
          // Extract drawable from icon tag
          const drawableMatch = match[0].match(/(?:drawable|name)="([^"]+)"/i);
          if (drawableMatch) {
            currentDrawable = drawableMatch[1];
          }
        } else if (tagName === 'adaptation' && currentDrawable) {
          const pkgMatch = match[0].match(/packageName="([^"]+)"/i);
          const actMatch = match[0].match(/startActivity="([^"]+)"/i);
          
          if (pkgMatch && actMatch) {
            parsedEntries.push({
              drawable: currentDrawable,
              package: pkgMatch[1],
              activity: actMatch[1]
            });
          }
        }
      }
    }
    
    return parsedEntries;
  };
  
  const generateOutput = (entriesList: XmlEntry[]) => {
    let output = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>\n<resources>\n\n    <category type="Custom" name="Apps Supported" />\n\n`;
    
    for (let entry of entriesList) {
      // Generate one icon followed by all its adaptations
      output += `    <icon name="${entry.drawable}" drawable="${entry.drawable}" tags="[]" />\n`;
      for (let activity of entry.activities) {
        output += `    <adaptation packageName="${entry.package}" startActivity="${activity}" />\n`;
      }
      output += '\n';
    }
    
    output += '</resources>';
    setOutputXml(output);
  };

  // Group entries by drawable+package and combine activities
  const groupEntries = (entriesToGroup: Array<{ package: string; activity: string; drawable: string; type: 'auto' | 'manual' | 'newXml' }>): XmlEntry[] => {
    const groupMap = new Map<string, XmlEntry>();
    
    for (const entry of entriesToGroup) {
      const key = `${entry.drawable}|${entry.package}`;
      
      if (groupMap.has(key)) {
        // Add activity to existing entry if not already present
        const existing = groupMap.get(key)!;
        if (!existing.activities.includes(entry.activity)) {
          existing.activities.push(entry.activity);
        }
      } else {
        // Create new grouped entry
        groupMap.set(key, {
          package: entry.package,
          activities: [entry.activity],
          drawable: entry.drawable,
          type: entry.type
        });
      }
    }
    
    return Array.from(groupMap.values());
  };

  const convertXml = (isManual: boolean = false) => {
    if (!inputXml.trim()) {
      if (isManual) toast.error("Input is empty");
      return;
    }

    const parsedEntries: Array<{ package: string; activity: string; drawable: string; type: 'auto' }> = [];
    
    // Try parsing icon/adaptation format first
    const iconAdaptationEntries = parseIconAdaptationFormat(inputXml);
    if (iconAdaptationEntries.length > 0) {
      iconAdaptationEntries.forEach(entry => {
        parsedEntries.push({ ...entry, type: 'auto' });
      });
    } else {
      // Fall back to ComponentInfo format
      try {
        const cleanedXml = extractXmlFromText(inputXml);
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(cleanedXml, 'text/xml');
        
        if (xmlDoc.querySelector('parsererror')) throw new Error('XML Parse Error');
        
        const items = xmlDoc.getElementsByTagName('item');
        for (let item of items) {
          const component = item.getAttribute('component');
          const drawable = item.getAttribute('drawable');
          
          if (component && drawable) {
            const parsed = parseComponentInfo(component);
            if (parsed) {
              parsedEntries.push({ ...parsed, drawable, type: 'auto' });
            }
          }
        }
      } catch (e) {
        const itemRegex = /<item[^>]*component="(ComponentInfo\{[^}]+\})"[^>]*drawable="([^"]+)"[^>]*\/>/gi;
        let match;
        
        while ((match = itemRegex.exec(inputXml)) !== null) {
          const parsed = parseComponentInfo(match[1]);
          if (parsed) {
            parsedEntries.push({ ...parsed, drawable: match[2], type: 'auto' });
          }
        }
      }
    }

    if (parsedEntries.length > 0) {
      const keptEntries = entries.filter(e => e.type !== 'auto');
      const newGroupedEntries = groupEntries(parsedEntries);
      const updatedEntries = [...keptEntries, ...newGroupedEntries];
      setEntries(updatedEntries);
      setOriginalOrder(updatedEntries);
      generateOutput(updatedEntries);
      toast.success(`Converted ${parsedEntries.length} entries into ${newGroupedEntries.length} grouped entries!`);
    } else if (isManual) {
      // If input is cleared, remove auto entries
      const keptEntries = entries.filter(e => e.type !== 'auto');
      setEntries(keptEntries);
      setOriginalOrder(keptEntries);
      generateOutput(keptEntries);
    }
  };


  const addEntries = () => {
    let addedCount = 0;
    const updatedEntries = [...entries];
    const updatedOriginal = [...originalOrder];
    let hasError = false;
    let detectedButExisting = 0; // Track entries that were detected but already exist

    // Check if user is trying to use manual entry method
    const isUsingManualEntry = packageName || activityName || drawableName;
    
    // Validate manual entry if any field is filled
    if (isUsingManualEntry) {
      const hasPackageError = !packageName;
      const hasActivityError = !activityName;
      const hasDrawableError = !drawableName;
      
      setPackageError(hasPackageError);
      setActivityError(hasActivityError);
      setDrawableError(hasDrawableError);
      
      if (hasPackageError || hasActivityError || hasDrawableError) {
        hasError = true;
      } else {
        // Check if entry with same drawable+package exists
        const existingIndex = updatedEntries.findIndex(
          e => e.drawable === drawableName && e.package === packageName
        );
        
        if (existingIndex !== -1) {
          // Add activity to existing entry if not already there
          if (!updatedEntries[existingIndex].activities.includes(activityName)) {
            updatedEntries[existingIndex].activities.push(activityName);
            addedCount++;
            toast.success("Activity added to existing entry!");
          } else {
            toast.error("This activity already exists for this entry");
            hasError = true;
          }
        } else {
          // Add new manual entry
          const newEntry: XmlEntry = {
            package: packageName,
            activities: [activityName],
            drawable: drawableName,
            type: 'manual'
          };
          updatedEntries.push(newEntry);
          updatedOriginal.push(newEntry);
          addedCount++;
        }
        
        setPackageName("");
        setActivityName("");
        setDrawableName("");
        setPackageError(false);
        setActivityError(false);
        setDrawableError(false);
      }
    }

    // Add entries from XML if provided
    if (newXml.trim()) {
      const parsedXmlEntries: Array<{ package: string; activity: string; drawable: string; type: 'newXml' }> = [];
      
      // Try parsing icon/adaptation format first
      const iconAdaptationEntries = parseIconAdaptationFormat(newXml);
      if (iconAdaptationEntries.length > 0) {
        iconAdaptationEntries.forEach(entry => {
          parsedXmlEntries.push({ ...entry, type: 'newXml' });
        });
      } else {
        // Fall back to ComponentInfo format
        try {
          const cleanedXml = extractXmlFromText(newXml);
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(cleanedXml, 'text/xml');
          
          if (xmlDoc.querySelector('parsererror')) throw new Error('XML Parse Error');
          
          const items = xmlDoc.getElementsByTagName('item');
          for (let item of items) {
            const component = item.getAttribute('component');
            const drawable = item.getAttribute('drawable');
            
            if (component && drawable) {
              const parsed = parseComponentInfo(component);
              if (parsed) {
                parsedXmlEntries.push({ ...parsed, drawable, type: 'newXml' });
              }
            }
          }
        } catch (e) {
          const itemRegex = /<item[^>]*component="(ComponentInfo\{[^}]+\})"[^>]*drawable="([^"]+)"[^>]*\/>/gi;
          let match;
          
          while ((match = itemRegex.exec(newXml)) !== null) {
            const parsed = parseComponentInfo(match[1]);
            if (parsed) {
              const drawable = match[2];
              parsedXmlEntries.push({ ...parsed, drawable, type: 'newXml' });
            }
          }
        }
      }

      if (parsedXmlEntries.length > 0) {
        // Group the parsed entries
        const groupedXmlEntries = groupEntries(parsedXmlEntries);
        
        // Merge with existing entries
        for (const newEntry of groupedXmlEntries) {
          const existingIndex = updatedEntries.findIndex(
            e => e.drawable === newEntry.drawable && e.package === newEntry.package
          );
          
          if (existingIndex !== -1) {
            // Merge activities
            for (const activity of newEntry.activities) {
              if (!updatedEntries[existingIndex].activities.includes(activity)) {
                updatedEntries[existingIndex].activities.push(activity);
                addedCount++;
              } else {
                detectedButExisting++;
              }
            }
          } else {
            // Add as new entry
            updatedEntries.push(newEntry);
            updatedOriginal.push(newEntry);
            addedCount++;
          }
        }
        
        setNewXml("");
        setNewXmlError(false);
      } else {
        toast.error("No items detected in XML");
        setNewXmlError(true);
        hasError = true;
      }
    }

    if (hasError) {
      return;
    }

    if (addedCount > 0) {
      setEntries(updatedEntries);
      setOriginalOrder(updatedOriginal);
      generateOutput(updatedEntries);
      toast.success(`Added ${addedCount} ${addedCount === 1 ? 'activity' : 'activities'}!`);
    } else if (detectedButExisting > 0) {
      toast.error(`All ${detectedButExisting} ${detectedButExisting === 1 ? 'entry' : 'entries'} already exist`);
    } else {
      toast.error("Please provide either manual entry fields or XML");
    }
  };

  const updateEntry = (index: number, updatedEntry: XmlEntry) => {
    const updatedEntries = [...entries];
    updatedEntries[index] = updatedEntry;
    setEntries(updatedEntries);
    
    const origIndex = originalOrder.findIndex(e => e === entries[index]);
    if (origIndex !== -1) {
      const updatedOriginal = [...originalOrder];
      updatedOriginal[origIndex] = updatedEntry;
      setOriginalOrder(updatedOriginal);
    }
    
    generateOutput(updatedEntries);
    toast.success("Entry updated");
  };

  const deleteEntry = useCallback((index: number) => {
    setEntries(prevEntries => {
      const deletedEntry = prevEntries[index];
      const updatedEntries = prevEntries.filter((_, i) => i !== index);
      setOriginalOrder(prev => prev.filter(e => e !== deletedEntry));
      generateOutput(updatedEntries);
      toast.success("Entry deleted");
      return updatedEntries;
    });
  }, []);

  const deleteAllEntries = () => {
    setEntries([]);
    setOriginalOrder([]);
    generateOutput([]);
    toast.success("All entries deleted");
  };

  const sortEntries = (type: 'asc' | 'desc' | 'original') => {
    if (entries.length === 0) {
      toast.error("No entries to sort");
      return;
    }

    let sortedEntries = [...entries];
    
    if (type === 'asc') {
      sortedEntries.sort((a, b) => a.drawable.localeCompare(b.drawable));
      toast.success("Sorted A-Z");
    } else if (type === 'desc') {
      sortedEntries.sort((a, b) => b.drawable.localeCompare(a.drawable));
      toast.success("Sorted Z-A");
    } else if (type === 'original') {
      sortedEntries = [...originalOrder];
      toast.success("Restored original order");
    }

    setEntries(sortedEntries);
    generateOutput(sortedEntries);
  };

  const copyOutput = () => {
    if (!outputXml) {
      toast.error("Nothing to copy");
      return;
    }
    navigator.clipboard.writeText(outputXml);
    toast.success("Copied to clipboard!");
  };

  const downloadOutput = () => {
    if (!outputXml) {
      toast.error("Nothing to download");
      return;
    }

    const blob = new Blob([outputXml], { type: 'text/xml;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'main.xml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast.success("Downloaded as main.xml");
  };

  const clearAll = () => {
    setInputXml("");
    setNewXml("");
    setOutputXml("");
    setPackageName("");
    setActivityName("");
    setDrawableName("");
    setEntries([]);
    setOriginalOrder([]);
    toast.success("Cleared");
  };

  const handleDragEnd = (result: any) => {
    if (!result.destination) return;
    if (hasActiveFilters) return; // Don't allow reordering when filters are active

    // Calculate actual indices accounting for pagination
    const sourcePageIndex = (currentPage - 1) * itemsPerPage + result.source.index;
    const destPageIndex = (currentPage - 1) * itemsPerPage + result.destination.index;
    
    if (sourcePageIndex === destPageIndex) return;
    
    // Reorder the entries array
    const newEntries = Array.from(entries);
    const [movedItem] = newEntries.splice(sourcePageIndex, 1);
    newEntries.splice(destPageIndex, 0, movedItem);

    setEntries(newEntries);
    generateOutput(newEntries);
    toast.success("Order updated");
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (inputXml.trim()) {
        convertXml(false);
      } else {
        // If input is cleared, remove auto entries
        const keptEntries = entries.filter(e => e.type !== 'auto');
        setEntries(keptEntries);
        setOriginalOrder(keptEntries);
        generateOutput(keptEntries);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [inputXml]);

  // Detect duplicates when package + activity combination matches
  const duplicateEntries = useMemo(() => {
    const duplicateMap = new Map<number, { package: boolean; activity: boolean; drawable: boolean; groupNumber: number }>();
    const groupMap = new Map<string, number>();
    let currentGroup = 0;
    
    // Check each entry's activities against other entries
    const activityPairs: Array<{ entryIndex: number; activity: string; package: string }> = [];
    entries.forEach((entry, index) => {
      entry.activities.forEach(activity => {
        activityPairs.push({ entryIndex: index, activity, package: entry.package });
      });
    });
    
    // Find duplicate package+activity combinations
    const packageActivityGroups = new Map<string, number[]>();
    activityPairs.forEach(pair => {
      const key = `${pair.package}|${pair.activity}`;
      if (!packageActivityGroups.has(key)) {
        packageActivityGroups.set(key, []);
      }
      packageActivityGroups.get(key)!.push(pair.entryIndex);
    });
    
    // Identify duplicate groups (where package+activity combo appears more than once)
    packageActivityGroups.forEach((indices, key) => {
      if (indices.length > 1) {
        currentGroup++;
        groupMap.set(key, currentGroup);
      }
    });
    
    // Build the duplicate map
    activityPairs.forEach(pair => {
      const key = `${pair.package}|${pair.activity}`;
      if (groupMap.has(key)) {
        duplicateMap.set(pair.entryIndex, { 
          package: true, 
          activity: true, 
          drawable: false,
          groupNumber: groupMap.get(key)!
        });
      }
    });
    
    return duplicateMap;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    let filtered = entries.map((entry, index) => ({ entry, originalIndex: index }))
      .filter(({ entry, originalIndex }) => {
        const matchesSearch = entry.drawable.toLowerCase().includes(searchTerm.toLowerCase());
        
        let matchesFilter = true;
        if (filterManual || filterNewXml || filterDuplicates || filterMultiActivity) {
          matchesFilter = 
            (filterManual && entry.type === 'manual') ||
            (filterNewXml && entry.type === 'newXml') ||
            (filterDuplicates && duplicateEntries.has(originalIndex)) ||
            (filterMultiActivity && entry.activities.length > 1);
        }
        
        return matchesSearch && matchesFilter;
      });

    // Sort duplicates by group number when filtering by duplicates
    if (filterDuplicates) {
      filtered.sort((a, b) => {
        const aInfo = duplicateEntries.get(a.originalIndex);
        const bInfo = duplicateEntries.get(b.originalIndex);
        
        if (aInfo && bInfo) {
          // Sort by group number first
          if (aInfo.groupNumber !== bInfo.groupNumber) {
            return aInfo.groupNumber - bInfo.groupNumber;
          }
        }
        
        // Then by drawable name
        return a.entry.drawable.localeCompare(b.entry.drawable);
      });
    }

    return filtered.map(({ entry }) => entry);
  }, [entries, searchTerm, filterManual, filterNewXml, filterDuplicates, filterMultiActivity, duplicateEntries]);

  // Paginate filtered entries for better performance
  const paginatedEntries = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredEntries.slice(startIndex, endIndex);
  }, [filteredEntries, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredEntries.length / itemsPerPage);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterManual, filterNewXml, filterDuplicates, filterMultiActivity]);

  const manualCount = useMemo(() => entries.filter(e => e.type === 'manual').length, [entries]);
  const newXmlCount = useMemo(() => entries.filter(e => e.type === 'newXml').length, [entries]);
  const duplicateCount = useMemo(() => duplicateEntries.size, [duplicateEntries]);
  const multiActivityCount = useMemo(() => entries.filter(e => e.activities.length > 1).length, [entries]);

  // Check if any filter is active
  const hasActiveFilters = searchTerm !== "" || filterManual || filterNewXml || filterDuplicates || filterMultiActivity;

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
        <Card className="overflow-hidden">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-white">{entries.length}</div>
                <div className="text-xs md:text-sm text-muted-foreground mt-1">Total Entries</div>
              </div>
              <div className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="overflow-hidden">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-purple-600 dark:text-purple-400">{multiActivityCount}</div>
                <div className="text-xs md:text-sm text-muted-foreground mt-1">Multi-Activity</div>
              </div>
              <div className="h-12 w-12 rounded-full bg-purple-500/10 flex items-center justify-center">
                <svg className="h-6 w-6 text-purple-600 dark:text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="overflow-hidden">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-green-600 dark:text-green-400">{newXmlCount}</div>
                <div className="text-xs md:text-sm text-muted-foreground mt-1">New XML</div>
              </div>
              <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center">
                <svg className="h-6 w-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="overflow-hidden">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-blue-600 dark:text-blue-400">{manualCount}</div>
                <div className="text-xs md:text-sm text-muted-foreground mt-1">Manual</div>
              </div>
              <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center">
                <svg className="h-6 w-6 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="overflow-hidden col-span-2 sm:col-span-1">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl md:text-3xl font-bold text-destructive">{duplicateCount}</div>
                <div className="text-xs md:text-sm text-muted-foreground mt-1">Duplicates</div>
              </div>
              <div className="h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
                <svg className="h-6 w-6 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Input/Output Grid */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Input XML</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={inputXml}
              onChange={(e) => setInputXml(e.target.value)}
              placeholder="Paste your XML here..."
              className="min-h-[300px] font-mono text-sm"
            />
            <Button onClick={() => convertXml(true)} className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" />
              Convert & Update
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Output XML</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={outputXml}
              readOnly
              placeholder="Converted XML will appear here..."
              className="min-h-[300px] font-mono text-sm"
            />
            <div className="flex gap-2">
              <Button onClick={copyOutput} variant="secondary" className="flex-1">
                <Copy className="mr-2 h-4 w-4" />
                Copy
              </Button>
              <Button onClick={downloadOutput} variant="secondary" className="flex-1">
                <Download className="mr-2 h-4 w-4" />
                Download
              </Button>
              <Button onClick={clearAll} variant="outline">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Entries */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Manually Add Entries</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="newXml" className="flex items-center gap-2">
              New XML
              <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-600 dark:text-green-400">
                New XML Entries
              </span>
            </Label>
            <Textarea
              id="newXml"
              value={newXml}
              onChange={(e) => {
                setNewXml(e.target.value);
                clearAllErrors();
              }}
              onFocus={clearAllErrors}
              placeholder="Paste XML here (duplicates will be ignored)..."
              className={`min-h-[150px] font-mono text-sm ${newXmlError ? "border-red-500" : ""}`}
            />
          </div>

          <div className="relative flex items-center gap-4 py-6">
            <div className="flex-1 border-t border-border"></div>
            <span className="text-sm text-muted-foreground font-medium">OR</span>
            <div className="flex-1 border-t border-border"></div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="drawableName" className="flex items-center gap-2">
                Drawable Name
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-600/20 text-blue-600 dark:text-blue-400 font-medium">
                  Manual
                </span>
              </Label>
              <Input
                id="drawableName"
                value={drawableName}
                onChange={(e) => {
                  setDrawableName(e.target.value);
                  clearAllErrors();
                }}
                onFocus={clearAllErrors}
                placeholder="app_icon"
                className={drawableError ? "border-red-500" : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="packageName">Package Name</Label>
              <Input
                id="packageName"
                value={packageName}
                onChange={(e) => {
                  setPackageName(e.target.value);
                  clearAllErrors();
                }}
                onFocus={clearAllErrors}
                placeholder="com.example.app"
                className={packageError ? "border-red-500" : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="activityName">Activity Name</Label>
              <Input
                id="activityName"
                value={activityName}
                onChange={(e) => {
                  setActivityName(e.target.value);
                  clearAllErrors();
                }}
                onFocus={clearAllErrors}
                placeholder="com.example.app.MainActivity"
                className={activityError ? "border-red-500" : ""}
              />
            </div>
          </div>
          
          <Button onClick={addEntries} className="w-full">
            <Plus className="mr-2 h-4 w-4" />
            Add Entry
          </Button>
        </CardContent>
      </Card>

      {/* Manage Entries */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center justify-between">
            <span>Manage Entries</span>
            {duplicateCount > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/20">
                <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                <span className="text-sm font-medium text-red-600 dark:text-red-400">
                  {duplicateCount} {duplicateCount === 1 ? 'Duplication' : 'Duplications'}
                </span>
              </div>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search entries by name..."
                className="pl-9 pr-9"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Checkbox
                id="filterMultiActivity"
                checked={filterMultiActivity}
                onCheckedChange={(checked) => setFilterMultiActivity(checked as boolean)}
              />
              <Label htmlFor="filterMultiActivity" className="cursor-pointer text-sm">Multi-Activity entries</Label>
              <Badge variant="outline" className="bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
                {multiActivityCount}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="filterNewXml"
                checked={filterNewXml}
                onCheckedChange={(checked) => setFilterNewXml(checked as boolean)}
              />
              <Label htmlFor="filterNewXml" className="cursor-pointer text-sm">New XML entries</Label>
              <Badge variant="outline" className="bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20">
                {newXmlCount}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="filterManual"
                checked={filterManual}
                onCheckedChange={(checked) => setFilterManual(checked as boolean)}
              />
              <Label htmlFor="filterManual" className="cursor-pointer text-sm">Manual entries</Label>
              <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20">
                {manualCount}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="filterDuplicates"
                checked={filterDuplicates}
                onCheckedChange={(checked) => setFilterDuplicates(checked as boolean)}
              />
              <Label htmlFor="filterDuplicates" className="cursor-pointer text-sm">Duplicates only</Label>
              <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20">
                {duplicateCount}
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => sortEntries('asc')} variant="outline" size="sm">
              <ArrowUpAZ className="mr-2 h-4 w-4" />
              Sort A-Z
            </Button>
            <Button onClick={() => sortEntries('desc')} variant="outline" size="sm">
              <ArrowDownAZ className="mr-2 h-4 w-4" />
              Sort Z-A
            </Button>
            <Button onClick={() => sortEntries('original')} variant="outline" size="sm">
              <RotateCcw className="mr-2 h-4 w-4" />
              Original Order
            </Button>
            <Button onClick={deleteAllEntries} variant="outline" size="sm">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete All
            </Button>
          </div>

          <div className="border rounded-lg max-h-[400px] overflow-y-auto">
            {filteredEntries.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No entries yet
              </div>
            ) : (
              <>
                <div className="p-2">
                  <DragDropContext onDragEnd={handleDragEnd}>
                    <Droppable droppableId="entries">
                      {(provided) => (
                        <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-2">
                          {(() => {
                            const rendered: JSX.Element[] = [];
                            let i = 0;
                            
                            while (i < paginatedEntries.length) {
                              const entry = paginatedEntries[i];
                              const actualIndex = entries.findIndex(e => e === entry);
                              const duplicateInfo = duplicateEntries.get(actualIndex);
                              
                              // Check if this is a duplicate and if the next entry has the same group number
                              if (duplicateInfo) {
                                const group: Array<{ entry: typeof entry; actualIndex: number; index: number }> = [];
                                group.push({ entry, actualIndex, index: i });
                                
                                // Look ahead for more entries with the same group number
                                let j = i + 1;
                                while (j < paginatedEntries.length) {
                                  const nextEntry = paginatedEntries[j];
                                  const nextActualIndex = entries.findIndex(e => e === nextEntry);
                                  const nextDuplicateInfo = duplicateEntries.get(nextActualIndex);
                                  
                                  if (nextDuplicateInfo && nextDuplicateInfo.groupNumber === duplicateInfo.groupNumber) {
                                    group.push({ entry: nextEntry, actualIndex: nextActualIndex, index: j });
                                    j++;
                                  } else {
                                    break;
                                  }
                                }
                                
                                // Render the group
                                rendered.push(
                                  <div key={`group-${duplicateInfo.groupNumber}-${i}`} className="border-2 border-red-500 rounded-lg overflow-hidden bg-secondary/20">
                                    {group.map((item, groupIdx) => (
                                      <div key={`${item.entry.drawable}-${item.actualIndex}`}>
                                        {groupIdx > 0 && <div className="mx-4 h-px bg-border"></div>}
                                         <Draggable 
                                          draggableId={`${item.entry.drawable}-${item.actualIndex}`} 
                                          index={item.index}
                                          isDragDisabled={hasActiveFilters}
                                        >
                                          {(provided) => (
                                            <div
                                              ref={provided.innerRef}
                                              {...provided.draggableProps}
                                            >
                                               <EntryItem
                                                entry={item.entry}
                                                index={item.actualIndex}
                                                onDelete={deleteEntry}
                                                onUpdate={updateEntry}
                                                isDragDisabled={hasActiveFilters}
                                                dragHandleProps={provided.dragHandleProps}
                                                editingEntry={editingEntry}
                                                setEditingEntry={setEditingEntry}
                                                editDialogOpen={editDialogOpen}
                                                setEditDialogOpen={setEditDialogOpen}
                                                isDuplicate={true}
                                                duplicateFields={duplicateEntries.get(item.actualIndex)}
                                                isGrouped={true}
                                              />
                                            </div>
                                          )}
                                        </Draggable>
                                      </div>
                                    ))}
                                  </div>
                                );
                                
                                i = j;
                              } else {
                                // Render single entry
                                rendered.push(
                                  <Draggable 
                                    key={`${entry.drawable}-${actualIndex}`} 
                                    draggableId={`${entry.drawable}-${actualIndex}`} 
                                    index={i}
                                    isDragDisabled={hasActiveFilters}
                                  >
                                    {(provided) => (
                                      <div
                                        ref={provided.innerRef}
                                        {...provided.draggableProps}
                                      >
                                        <EntryItem
                                          entry={entry}
                                          index={actualIndex}
                                          onDelete={deleteEntry}
                                          onUpdate={updateEntry}
                                          isDragDisabled={hasActiveFilters}
                                          dragHandleProps={provided.dragHandleProps}
                                          editingEntry={editingEntry}
                                          setEditingEntry={setEditingEntry}
                                          editDialogOpen={editDialogOpen}
                                          setEditDialogOpen={setEditDialogOpen}
                                          isDuplicate={false}
                                          duplicateFields={undefined}
                                          isGrouped={false}
                                        />
                                      </div>
                                    )}
                                  </Draggable>
                                );
                                i++;
                              }
                            }
                            
                            return <>{rendered}</>;
                          })()}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </DragDropContext>
                </div>
                
                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t p-4 bg-muted/20">
                    <div className="text-sm text-muted-foreground">
                      Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredEntries.length)} of {filteredEntries.length} entries
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        variant="outline"
                        size="sm"
                      >
                        Previous
                      </Button>
                      <div className="flex items-center gap-1">
                        <span className="text-sm px-2">
                          Page {currentPage} of {totalPages}
                        </span>
                      </div>
                      <Button
                        onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                        variant="outline"
                        size="sm"
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
