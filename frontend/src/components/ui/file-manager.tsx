'use client';

import React, { useState, useCallback } from 'react';
import { 
  FileText, 
  Image, 
  Video, 
  Music, 
  Archive, 
  File, 
  Folder,
  FolderOpen,
  Upload,
  Download,
  Trash2,
  Share2,
  Eye,
  Edit,
  MoreVertical,
  Grid3X3,
  List,
  Search,
  Filter,
  SortAsc,
  SortDesc,
  Plus,
  X,
  Check,
  AlertTriangle,
  Clock,
  CheckCircle,
  Copy,
  Move,
  Tag,
  Users,
  Calendar,
  HardDrive
} from 'lucide-react';
import { Button } from './button';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Input } from './input';
import { Badge } from './badge';
import { Progress } from './progress';
import { Checkbox } from './checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from './tooltip';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from './sheet';
import { useFiles, FileMetadata, FileType, UploadTask } from '@/contexts/file-context';
import { useTranslations } from 'next-intl';
import { useAnalytics } from '@/contexts/analytics-context';
import { formatFileSize, formatDateTime, cn } from '@/lib/utils';

// File type icons
const getFileTypeIcon = (fileType: FileType, className: string = 'w-5 h-5') => {
  switch (fileType) {
    case 'image':
      return <Image className={cn(className, 'text-green-600')} />;
    case 'document':
      return <FileText className={cn(className, 'text-blue-600')} />;
    case 'video':
      return <Video className={cn(className, 'text-purple-600')} />;
    case 'audio':
      return <Music className={cn(className, 'text-orange-600')} />;
    case 'archive':
      return <Archive className={cn(className, 'text-yellow-600')} />;
    default:
      return <File className={cn(className, 'text-gray-600')} />;
  }
};

// File status badge
const getStatusBadge = (status: string, tStatus: (key: string) => string) => {
  const statusConfig = {
    uploading: { key: 'uploading', variant: 'warning' as const, icon: Clock },
    processing: { key: 'processing', variant: 'warning' as const, icon: Clock },
    ready: { key: 'ready', variant: 'success' as const, icon: CheckCircle },
    error: { key: 'error', variant: 'destructive' as const, icon: AlertTriangle },
    deleted: { key: 'deleted', variant: 'secondary' as const, icon: Trash2 },
  };

  const config = statusConfig[status as keyof typeof statusConfig];
  if (!config) return null;

  const Icon = config.icon;
  return (
    <Badge variant={config.variant} className="text-xs">
      <Icon className="w-3 h-3 mr-1" />
      {tStatus(config.key)}
    </Badge>
  );
};

// File Card Component
interface FileCardProps {
  file: FileMetadata;
  isSelected: boolean;
  viewMode: 'grid' | 'list';
  onSelect: (fileId: string) => void;
  onPreview: (file: FileMetadata) => void;
}

function FileCard({ file, isSelected, viewMode, onSelect, onPreview }: FileCardProps) {
  const t = useTranslations('files'); const tStatus = useTranslations('status'); const tCommon = useTranslations('common');
  const { trackUserInteraction } = useAnalytics();
  const { deleteFiles } = useFiles();

  const handleDelete = async () => {
    try {
      await deleteFiles([file.id]);
      trackUserInteraction('file_manager', 'delete_file', { fileId: file.id });
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const handlePreview = () => {
    onPreview(file);
    trackUserInteraction('file_manager', 'preview_file', { 
      fileId: file.id, 
      fileType: file.fileType 
    });
  };

  if (viewMode === 'list') {
    return (
      <div className={cn(
        'flex items-center space-x-3 p-3 rounded-lg border hover:shadow-md transition-shadow',
        isSelected ? 'bg-blue-50 border-blue-200' : 'bg-white border-gray-200'
      )}>
        <Checkbox 
          checked={isSelected}
          onCheckedChange={() => onSelect(file.id)}
        />
        
        <div className="flex-shrink-0">
          {file.thumbnailUrl ? (
            <img
              src={file.thumbnailUrl}
              alt={file.name}
              className="w-10 h-10 rounded object-cover"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
                target.nextElementSibling?.classList.remove('hidden');
              }}
            />
          ) : null}
          <div className={cn('w-10 h-10 flex items-center justify-center bg-gray-100 rounded', file.thumbnailUrl && 'hidden')}>
            {getFileTypeIcon(file.fileType, 'w-5 h-5')}
          </div>
        </div>
        
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-gray-900 truncate">{file.name}</h3>
          <div className="flex items-center space-x-2 mt-1">
            {getStatusBadge(file.status, tStatus)}
            <span className="text-xs text-gray-500">{formatFileSize(file.size)}</span>
            <span className="text-xs text-gray-500">{formatDateTime(file.uploadedAt)}</span>
          </div>
        </div>
        
        <div className="flex items-center space-x-1">
          <Button variant="ghost" size="sm" onClick={handlePreview}>
            <Eye className="w-4 h-4" />
          </Button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={handlePreview}>
                <Eye className="w-4 h-4 mr-2" />
                {t('preview')}
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Download className="w-4 h-4 mr-2" />
                {t('download')}
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Share2 className="w-4 h-4 mr-2" />
                {t('share')}
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Edit className="w-4 h-4 mr-2" />
                {t('edit')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleDelete} className="text-red-600">
                <Trash2 className="w-4 h-4 mr-2" />
                {tCommon('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    );
  }

  // Grid view
  return (
    <Card className={cn(
      'cursor-pointer hover:shadow-md transition-shadow',
      isSelected ? 'ring-2 ring-blue-500' : ''
    )}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <Checkbox 
            checked={isSelected}
            onCheckedChange={() => onSelect(file.id)}
            className="mt-1"
          />
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={handlePreview}>
                <Eye className="w-4 h-4 mr-2" />
                {t('preview')}
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Download className="w-4 h-4 mr-2" />
                {t('download')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleDelete} className="text-red-600">
                <Trash2 className="w-4 h-4 mr-2" />
                {tCommon('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        
        <div className="flex flex-col items-center text-center" onClick={handlePreview}>
          {file.thumbnailUrl ? (
            <img
              src={file.thumbnailUrl}
              alt={file.name}
              className="w-16 h-16 rounded object-cover mb-3"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = 'none';
                target.nextElementSibling?.classList.remove('hidden');
              }}
            />
          ) : null}
          <div className={cn('w-16 h-16 flex items-center justify-center bg-gray-100 rounded mb-3', file.thumbnailUrl && 'hidden')}>
            {getFileTypeIcon(file.fileType, 'w-8 h-8')}
          </div>
          
          <h3 className="text-sm font-medium text-gray-900 truncate w-full mb-1">{file.name}</h3>
          <div className="flex flex-col items-center space-y-1">
            {getStatusBadge(file.status, tStatus)}
            <span className="text-xs text-gray-500">{formatFileSize(file.size)}</span>
          </div>
        </div>
        
        {file.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {file.tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
            {file.tags.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{file.tags.length - 3}
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Upload Progress Component
interface UploadProgressProps {
  tasks: UploadTask[];
  onCancel: (taskId: string) => void;
  onClearCompleted: () => void;
}

function UploadProgress({ tasks, onCancel, onClearCompleted }: UploadProgressProps) {
  const t = useTranslations('files'); const tStatus = useTranslations('status'); const tCommon = useTranslations('common');
  
  if (tasks.length === 0) return null;

  const completedTasks = tasks.filter(task => ['completed', 'error'].includes(task.status));

  return (
    <Card className="fixed bottom-4 right-4 w-80 z-50 shadow-lg">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">
            {t('uploadProgress')}
          </CardTitle>
          {completedTasks.length > 0 && (
            <Button variant="ghost" size="sm" onClick={onClearCompleted}>
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="pt-0 max-h-60 overflow-y-auto">
        <div className="space-y-3">
          {tasks.map((task) => (
            <div key={task.id} className="flex items-center space-x-2 p-2 bg-gray-50 rounded">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium truncate">{task.file.name}</span>
                  {task.status === 'uploading' && (
                    <Button variant="ghost" size="sm" onClick={() => onCancel(task.id)}>
                      <X className="w-3 h-3" />
                    </Button>
                  )}
                </div>
                
                {task.status === 'uploading' ? (
                  <Progress value={task.progress} className="h-1" />
                ) : task.status === 'completed' ? (
                  <div className="flex items-center space-x-1 text-xs text-green-600">
                    <CheckCircle className="w-3 h-3" />
                    <span>{t('complete')}</span>
                  </div>
                ) : task.status === 'error' ? (
                  <div className="flex items-center space-x-1 text-xs text-red-600">
                    <AlertTriangle className="w-3 h-3" />
                    <span>{task.error || tStatus('error')}</span>
                  </div>
                ) : (
                  <div className="text-xs text-gray-500">
                    {t('waiting')}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// Main File Manager Component
interface FileManagerProps {
  className?: string;
  compact?: boolean;
}

export function FileManager({ className, compact = false }: FileManagerProps) {
  const {
    files,
    folders,
    selectedFiles,
    uploadTasks,
    isLoading,
    uploadFiles,
    selectFile,
    selectMultipleFiles,
    clearSelection,
    searchFiles,
    cancelUpload,
    clearCompletedUploads,
  } = useFiles();
  
  const t = useTranslations('files'); const tStatus = useTranslations('status'); const tCommon = useTranslations('common');
  const { trackUserInteraction } = useAnalytics();
  
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFile, setSelectedFile] = useState<FileMetadata | null>(null);
  const [showUploadProgress, setShowUploadProgress] = useState(true);

  // File drop handling
  const handleFileDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      uploadFiles(files);
      trackUserInteraction('file_manager', 'drag_drop_upload', { fileCount: files.length });
    }
  }, [uploadFiles, trackUserInteraction]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  // File selection
  const handleSelectAll = () => {
    if (selectedFiles.length === files.length) {
      clearSelection();
    } else {
      selectMultipleFiles(files.map(f => f.id));
    }
  };

  // Search
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    searchFiles(query);
  };

  // File preview
  const handlePreview = (file: FileMetadata) => {
    setSelectedFile(file);
  };

  return (
    <TooltipProvider>
      <div className={cn('space-y-6', className)}>
        {/* Toolbar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <h2 className="text-lg font-semibold">
              {t('management')}
            </h2>
            
            <Badge variant="secondary">
              {files.length} {t('filesCount')}
            </Badge>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <Input
                placeholder={t('search')}
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            
            <Select value={viewMode} onValueChange={(value: 'grid' | 'list') => setViewMode(value)}>
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="grid">
                  <div className="flex items-center space-x-2">
                    <Grid3X3 className="w-4 h-4" />
                    <span>{t('grid')}</span>
                  </div>
                </SelectItem>
                <SelectItem value="list">
                  <div className="flex items-center space-x-2">
                    <List className="w-4 h-4" />
                    <span>{t('list')}</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => document.getElementById('file-upload')?.click()}
            >
              <Upload className="w-4 h-4 mr-2" />
              {t('upload')}
            </Button>
          </div>
        </div>

        {/* Selection toolbar */}
        {selectedFiles.length > 0 && (
          <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-center space-x-3">
              <Checkbox 
                checked={selectedFiles.length === files.length}
                indeterminate={selectedFiles.length > 0 && selectedFiles.length < files.length}
                onCheckedChange={handleSelectAll}
              />
              <span className="text-sm font-medium">
                {selectedFiles.length} {t('selected')}
              </span>
            </div>
            
            <div className="flex items-center space-x-2">
              <Button variant="outline" size="sm">
                <Download className="w-4 h-4 mr-2" />
                {t('download')}
              </Button>
              <Button variant="outline" size="sm">
                <Share2 className="w-4 h-4 mr-2" />
                {t('share')}
              </Button>
              <Button variant="outline" size="sm">
                <Tag className="w-4 h-4 mr-2" />
                {t('tag')}
              </Button>
              <Button variant="outline" size="sm" className="text-red-600">
                <Trash2 className="w-4 h-4 mr-2" />
                {tCommon('delete')}
              </Button>
              <Button variant="ghost" size="sm" onClick={clearSelection}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* File grid/list */}
        <div
          className={cn(
            'min-h-96 border-2 border-dashed border-gray-300 rounded-lg p-6',
            'hover:border-gray-400 transition-colors',
            files.length === 0 && 'flex items-center justify-center'
          )}
          onDrop={handleFileDrop}
          onDragOver={handleDragOver}
        >
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-gray-600">
                  {t('loading')}
                </p>
              </div>
            </div>
          ) : files.length === 0 ? (
            <div className="text-center py-12">
              <HardDrive className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                {t('empty')}
              </h3>
              <p className="text-gray-600 mb-4">
                {t('emptyUploadHint')}
              </p>
              <Button onClick={() => document.getElementById('file-upload')?.click()}>
                <Upload className="w-4 h-4 mr-2" />
                {t('choose')}
              </Button>
            </div>
          ) : (
            <div className={cn(
              viewMode === 'grid' 
                ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4'
                : 'space-y-2'
            )}>
              {files.map((file) => (
                <FileCard
                  key={file.id}
                  file={file}
                  isSelected={selectedFiles.includes(file.id)}
                  viewMode={viewMode}
                  onSelect={selectFile}
                  onPreview={handlePreview}
                />
              ))}
            </div>
          )}
        </div>

        {/* Hidden file input */}
        <input
          id="file-upload"
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length > 0) {
              uploadFiles(files);
            }
          }}
        />

        {/* Upload progress */}
        {showUploadProgress && uploadTasks.length > 0 && (
          <UploadProgress
            tasks={uploadTasks}
            onCancel={cancelUpload}
            onClearCompleted={clearCompletedUploads}
          />
        )}
      </div>
    </TooltipProvider>
  );
}