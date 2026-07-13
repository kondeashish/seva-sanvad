'use client';

import React, { createContext, useContext, useState, useCallback, useRef, useMemo } from 'react';
import { toast } from 'sonner';
import { useAuth } from './auth-context';
import { useTranslations } from 'next-intl';
import { useAnalytics } from './analytics-context';
import { apiClient } from '@/services/api-client';

// File types and interfaces
export type FileType = 'image' | 'document' | 'video' | 'audio' | 'archive' | 'other';
export type FileStatus = 'uploading' | 'processing' | 'ready' | 'error' | 'deleted';
export type FileVisibility = 'private' | 'internal' | 'public';

export interface FileMetadata {
  id: string;
  name: string;
  originalName: string;
  size: number;
  type: string;
  fileType: FileType;
  status: FileStatus;
  visibility: FileVisibility;
  url?: string;
  thumbnailUrl?: string;
  downloadUrl?: string;
  description?: string;
  tags: string[];
  folder?: string;
  uploadedBy: string;
  uploadedAt: string;
  updatedAt: string;
  version: number;
  versions?: FileVersion[];
  permissions: FilePermissions;
  metadata: {
    width?: number;
    height?: number;
    duration?: number;
    pages?: number;
    checksum?: string;
    virusScanStatus?: 'pending' | 'clean' | 'infected' | 'error';
  };
}

export interface FileVersion {
  id: string;
  version: number;
  name: string;
  size: number;
  uploadedBy: string;
  uploadedAt: string;
  url: string;
  changes?: string;
}

export interface FilePermissions {
  canRead: boolean;
  canWrite: boolean;
  canDelete: boolean;
  canShare: boolean;
  canDownload: boolean;
  sharedWith: string[];
}

export interface Folder {
  id: string;
  name: string;
  path: string;
  parentId?: string;
  description?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  permissions: FilePermissions;
  fileCount: number;
  subFolders: Folder[];
}

export interface UploadTask {
  id: string;
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'processing' | 'completed' | 'error';
  error?: string;
  result?: FileMetadata;
  abortController?: AbortController;
}

export interface FileFilter {
  type?: FileType[];
  status?: FileStatus[];
  folder?: string;
  tags?: string[];
  uploadedBy?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
  searchQuery?: string;
}

export interface FileSortOption {
  field: 'name' | 'size' | 'uploadedAt' | 'type' | 'status';
  direction: 'asc' | 'desc';
}

interface FileContextType {
  // Files and folders
  files: FileMetadata[];
  folders: Folder[];
  currentFolder?: Folder;
  selectedFiles: string[];
  
  // Upload tasks
  uploadTasks: UploadTask[];
  
  // State
  isLoading: boolean;
  error: string | null;
  
  // File operations
  uploadFiles: (files: File[], folder?: string, options?: UploadOptions) => Promise<string[]>;
  deleteFiles: (fileIds: string[]) => Promise<void>;
  moveFiles: (fileIds: string[], targetFolderId: string) => Promise<void>;
  copyFiles: (fileIds: string[], targetFolderId: string) => Promise<void>;
  renameFile: (fileId: string, newName: string) => Promise<void>;
  updateFileMetadata: (fileId: string, metadata: Partial<FileMetadata>) => Promise<void>;
  
  // File versions
  uploadFileVersion: (fileId: string, file: File, changes?: string) => Promise<FileVersion>;
  getFileVersions: (fileId: string) => Promise<FileVersion[]>;
  restoreFileVersion: (fileId: string, versionId: string) => Promise<void>;
  
  // Folder operations
  createFolder: (name: string, parentId?: string, description?: string) => Promise<Folder>;
  deleteFolder: (folderId: string) => Promise<void>;
  renameFolder: (folderId: string, newName: string) => Promise<void>;
  moveFolder: (folderId: string, targetParentId?: string) => Promise<void>;
  
  // Navigation
  navigateToFolder: (folderId?: string) => Promise<void>;
  
  // Selection
  selectFile: (fileId: string) => void;
  selectMultipleFiles: (fileIds: string[]) => void;
  clearSelection: () => void;
  
  // Search and filter
  searchFiles: (query: string, filters?: FileFilter) => Promise<void>;
  setFilter: (filters: FileFilter) => void;
  setSortOption: (sort: FileSortOption) => void;
  
  // Sharing and permissions
  shareFiles: (fileIds: string[], userIds: string[], permissions: Partial<FilePermissions>) => Promise<void>;
  getSharedFiles: () => Promise<FileMetadata[]>;
  
  // Bulk operations
  downloadFiles: (fileIds: string[]) => Promise<void>;
  addTags: (fileIds: string[], tags: string[]) => Promise<void>;
  removeTags: (fileIds: string[], tags: string[]) => Promise<void>;
  
  // Upload management
  cancelUpload: (taskId: string) => void;
  retryUpload: (taskId: string) => Promise<void>;
  clearCompletedUploads: () => void;
}

export interface UploadOptions {
  visibility?: FileVisibility;
  description?: string;
  tags?: string[];
  autoProcess?: boolean;
  generateThumbnail?: boolean;
  virusScan?: boolean;
}

const FileContext = createContext<FileContextType | null>(null);

export const useFiles = () => {
  const context = useContext(FileContext);
  if (!context) {
    throw new Error('useFiles must be used within FileProvider');
  }
  return context;
};

interface FileProviderProps {
  children: React.ReactNode;
}

export function FileProvider({ children }: FileProviderProps) {
  const { user } = useAuth();
  const t = useTranslations('files');
  const { trackUserInteraction } = useAnalytics();
  
  // State
  const [files, setFiles] = useState<FileMetadata[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [currentFolder, setCurrentFolder] = useState<Folder | undefined>();
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentFilter, setCurrentFilter] = useState<FileFilter>({});
  const [currentSort, setCurrentSort] = useState<FileSortOption>({ field: 'uploadedAt', direction: 'desc' });
  
  // Upload counter for generating unique IDs
  const uploadCounter = useRef(0);

  // Load files for current folder
  const loadFiles = useCallback(async (folderId?: string) => {
    if (!user?.id) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const params = new URLSearchParams();
      params.set('userId', user.id);
      if (folderId) params.set('folderId', folderId);
      if (currentFilter.searchQuery) params.set('searchQuery', currentFilter.searchQuery);
      params.set('sortField', currentSort.field);
      params.set('sortDirection', currentSort.direction);
      
      const response = await apiClient.get(`/files?${params.toString()}`);
      
      if (response.success && response.data) {
        setFiles(response.data.files || []);
        setFolders(response.data.folders || []);
        setCurrentFolder(response.data.currentFolder);
      }
    } catch (error) {
      console.error('Failed to load files:', error);
      setError('Failed to load files');
      
      // Mock data for development
      const mockFiles: FileMetadata[] = [
        {
          id: 'file-1',
          name: 'feedback-report-january.pdf',
          originalName: 'Feedback Report January 2024.pdf',
          size: 2457600, // 2.4 MB
          type: 'application/pdf',
          fileType: 'document',
          status: 'ready',
          visibility: 'internal',
          url: '/api/files/file-1/view',
          downloadUrl: '/api/files/file-1/download',
          thumbnailUrl: '/api/files/file-1/thumbnail',
          description: 'Monthly feedback analysis report',
          tags: ['report', 'feedback', 'january', 'analysis'],
          uploadedBy: user.id,
          uploadedAt: '2024-01-31T14:30:00Z',
          updatedAt: '2024-01-31T14:30:00Z',
          version: 1,
          permissions: {
            canRead: true,
            canWrite: true,
            canDelete: true,
            canShare: true,
            canDownload: true,
            sharedWith: [],
          },
          metadata: {
            pages: 25,
            checksum: 'abc123def456',
            virusScanStatus: 'clean',
          },
        },
        {
          id: 'file-2',
          name: 'assk-center-photo.jpg',
          originalName: 'ASSK Center Front View.jpg',
          size: 1843200, // 1.8 MB
          type: 'image/jpeg',
          fileType: 'image',
          status: 'ready',
          visibility: 'public',
          url: '/api/files/file-2/view',
          downloadUrl: '/api/files/file-2/download',
          thumbnailUrl: '/api/files/file-2/thumbnail',
          description: 'ASSK center building photograph',
          tags: ['photo', 'assk', 'building'],
          uploadedBy: user.id,
          uploadedAt: '2024-01-30T10:15:00Z',
          updatedAt: '2024-01-30T10:15:00Z',
          version: 1,
          permissions: {
            canRead: true,
            canWrite: true,
            canDelete: true,
            canShare: true,
            canDownload: true,
            sharedWith: [],
          },
          metadata: {
            width: 1920,
            height: 1080,
            checksum: 'def456ghi789',
            virusScanStatus: 'clean',
          },
        },
      ];
      
      setFiles(mockFiles);
      setFolders([]);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, currentFilter, currentSort]);

  // Upload files
  const uploadFiles = useCallback(async (
    filesToUpload: File[], 
    folder?: string, 
    options: UploadOptions = {}
  ): Promise<string[]> => {
    const taskIds: string[] = [];
    
    for (const file of filesToUpload) {
      const taskId = `upload-${++uploadCounter.current}`;
      const abortController = new AbortController();
      
      const task: UploadTask = {
        id: taskId,
        file,
        progress: 0,
        status: 'pending',
        abortController,
      };
      
      taskIds.push(taskId);
      
      setUploadTasks(prev => [...prev, task]);
      
      // Start upload asynchronously
      performUpload(task, folder, options).catch((error) => {
        console.error('Upload failed:', error);
        updateUploadTask(taskId, { 
          status: 'error', 
          error: error.message || 'Upload failed' 
        });
      });
    }
    
    trackUserInteraction('file_management', 'upload_files', {
      fileCount: filesToUpload.length,
      totalSize: filesToUpload.reduce((sum, file) => sum + file.size, 0),
    });
    
    return taskIds;
  }, [trackUserInteraction]);

  // Perform individual file upload
  const performUpload = async (task: UploadTask, folder?: string, options: UploadOptions = {}) => {
    const { id, file, abortController } = task;
    
    updateUploadTask(id, { status: 'uploading' });
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('userId', user?.id || '');
      if (folder) formData.append('folderId', folder);
      if (options.visibility) formData.append('visibility', options.visibility);
      if (options.description) formData.append('description', options.description);
      if (options.tags) formData.append('tags', JSON.stringify(options.tags));
      
      const uploadConfig: Parameters<typeof apiClient.uploadFile>[2] = {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            updateUploadTask(id, { progress });
          }
        },
      };

      if (abortController?.signal) {
        uploadConfig.signal = abortController.signal;
      }

      const response = await apiClient.uploadFile<{ file: FileMetadata }>('/files/upload', formData, uploadConfig);
      
      if (response.success && response.data?.file) {
        updateUploadTask(id, { 
          status: 'completed', 
          result: response.data.file,
          progress: 100 
        });
        
        // Add to files list
        setFiles(prev => [response.data.file, ...prev]);
        
        toast.success(t('uploadSuccess', { name: file.name }));
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        updateUploadTask(id, { status: 'error', error: 'Upload cancelled' });
      } else {
        updateUploadTask(id, { 
          status: 'error', 
          error: error.message || 'Upload failed' 
        });
        
        toast.error(t('uploadFailed', { name: file.name }));
      }
    }
  };

  // Update upload task
  const updateUploadTask = useCallback((taskId: string, updates: Partial<UploadTask>) => {
    setUploadTasks(prev => 
      prev.map(task => 
        task.id === taskId ? { ...task, ...updates } : task
      )
    );
  }, []);

  // File operations
  const deleteFiles = useCallback(async (fileIds: string[]) => {
    try {
      await apiClient.delete('/files/bulk-delete', { data: { fileIds } });
      setFiles(prev => prev.filter(file => !fileIds.includes(file.id)));
      setSelectedFiles(prev => prev.filter(id => !fileIds.includes(id)));
      
      toast.success(t('filesDeleted', { count: fileIds.length }));
      
      trackUserInteraction('file_management', 'delete_files', { count: fileIds.length });
    } catch (error) {
      console.error('Failed to delete files:', error);
      toast.error(t('deleteFailed'));
    }
  }, [t, trackUserInteraction]);

  // Navigation
  const navigateToFolder = useCallback(async (folderId?: string) => {
    await loadFiles(folderId);
  }, [loadFiles]);

  // Selection
  const selectFile = useCallback((fileId: string) => {
    setSelectedFiles(prev => {
      if (prev.includes(fileId)) {
        return prev.filter(id => id !== fileId);
      }
      return [...prev, fileId];
    });
  }, []);

  const selectMultipleFiles = useCallback((fileIds: string[]) => {
    setSelectedFiles(fileIds);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedFiles([]);
  }, []);

  // Search and filter
  const searchFiles = useCallback(async (query: string, filters: FileFilter = {}) => {
    setCurrentFilter({ ...filters, searchQuery: query });
    await loadFiles(currentFolder?.id);
  }, [currentFolder?.id, loadFiles]);

  const setFilter = useCallback((filters: FileFilter) => {
    setCurrentFilter(filters);
    loadFiles(currentFolder?.id);
  }, [currentFolder?.id, loadFiles]);

  const setSortOption = useCallback((sort: FileSortOption) => {
    setCurrentSort(sort);
    loadFiles(currentFolder?.id);
  }, [currentFolder?.id, loadFiles]);

  // Upload management
  const cancelUpload = useCallback((taskId: string) => {
    setUploadTasks(prev => {
      const task = prev.find(t => t.id === taskId);
      if (task?.abortController) {
        task.abortController.abort();
      }
      return prev.map(t => 
        t.id === taskId ? { ...t, status: 'error' as const, error: 'Cancelled' } : t
      );
    });
  }, []);

  const clearCompletedUploads = useCallback(() => {
    setUploadTasks(prev => 
      prev.filter(task => !['completed', 'error'].includes(task.status))
    );
  }, []);

  // Placeholder implementations for other methods
  const moveFiles = useCallback(async (fileIds: string[], targetFolderId: string) => {
    // Implementation would move files to target folder
    console.log('Moving files:', fileIds, 'to folder:', targetFolderId);
  }, []);

  const copyFiles = useCallback(async (fileIds: string[], targetFolderId: string) => {
    // Implementation would copy files to target folder
    console.log('Copying files:', fileIds, 'to folder:', targetFolderId);
  }, []);

  const renameFile = useCallback(async (fileId: string, newName: string) => {
    // Implementation would rename file
    console.log('Renaming file:', fileId, 'to:', newName);
  }, []);

  const updateFileMetadata = useCallback(async (fileId: string, metadata: Partial<FileMetadata>) => {
    // Implementation would update file metadata
    console.log('Updating file metadata:', fileId, metadata);
  }, []);

  const uploadFileVersion = useCallback(async (fileId: string, file: File, changes?: string): Promise<FileVersion> => {
    // Implementation would upload new file version
    throw new Error('Not implemented');
  }, []);

  const getFileVersions = useCallback(async (fileId: string): Promise<FileVersion[]> => {
    // Implementation would get file versions
    return [];
  }, []);

  const restoreFileVersion = useCallback(async (fileId: string, versionId: string) => {
    // Implementation would restore file version
    console.log('Restoring file version:', fileId, versionId);
  }, []);

  const createFolder = useCallback(async (name: string, parentId?: string, description?: string): Promise<Folder> => {
    // Implementation would create folder
    throw new Error('Not implemented');
  }, []);

  const deleteFolder = useCallback(async (folderId: string) => {
    // Implementation would delete folder
    console.log('Deleting folder:', folderId);
  }, []);

  const renameFolder = useCallback(async (folderId: string, newName: string) => {
    // Implementation would rename folder
    console.log('Renaming folder:', folderId, 'to:', newName);
  }, []);

  const moveFolder = useCallback(async (folderId: string, targetParentId?: string) => {
    // Implementation would move folder
    console.log('Moving folder:', folderId, 'to parent:', targetParentId);
  }, []);

  const shareFiles = useCallback(async (fileIds: string[], userIds: string[], permissions: Partial<FilePermissions>) => {
    // Implementation would share files with users
    console.log('Sharing files:', fileIds, 'with users:', userIds, 'permissions:', permissions);
  }, []);

  const getSharedFiles = useCallback(async (): Promise<FileMetadata[]> => {
    // Implementation would get shared files
    return [];
  }, []);

  const downloadFiles = useCallback(async (fileIds: string[]) => {
    // Implementation would download files
    console.log('Downloading files:', fileIds);
  }, []);

  const addTags = useCallback(async (fileIds: string[], tags: string[]) => {
    // Implementation would add tags to files
    console.log('Adding tags:', tags, 'to files:', fileIds);
  }, []);

  const removeTags = useCallback(async (fileIds: string[], tags: string[]) => {
    // Implementation would remove tags from files
    console.log('Removing tags:', tags, 'from files:', fileIds);
  }, []);

  const retryUpload = useCallback(async (taskId: string) => {
    const task = uploadTasks.find(t => t.id === taskId);
    if (task) {
      const newAbortController = new AbortController();
      setUploadTasks(prev =>
        prev.map(t => {
          if (t.id !== taskId) return t;
          const { error: _error, ...rest } = t;
          return {
            ...rest,
            status: 'pending' as const,
            progress: 0,
            abortController: newAbortController,
          };
        })
      );
      
      performUpload({ ...task, abortController: newAbortController }).catch(console.error);
    }
  }, [uploadTasks]);

  // Load files on mount and when user changes
  React.useEffect(() => {
    if (user?.id) {
      loadFiles();
    }
  }, [user?.id, loadFiles]);

  const contextValue = useMemo<FileContextType>(
    () => ({
      files,
      folders,
      ...(currentFolder ? { currentFolder } : {}),
      selectedFiles,
      uploadTasks,
      isLoading,
      error,
      uploadFiles,
      deleteFiles,
      moveFiles,
      copyFiles,
      renameFile,
      updateFileMetadata,
      uploadFileVersion,
      getFileVersions,
      restoreFileVersion,
      createFolder,
      deleteFolder,
      renameFolder,
      moveFolder,
      navigateToFolder,
      selectFile,
      selectMultipleFiles,
      clearSelection,
      searchFiles,
      setFilter,
      setSortOption,
      shareFiles,
      getSharedFiles,
      downloadFiles,
      addTags,
      removeTags,
      cancelUpload,
      retryUpload,
      clearCompletedUploads,
    }),
    [
      files,
      folders,
      currentFolder,
      selectedFiles,
      uploadTasks,
      isLoading,
      error,
      uploadFiles,
      deleteFiles,
      moveFiles,
      copyFiles,
      renameFile,
      updateFileMetadata,
      uploadFileVersion,
      getFileVersions,
      restoreFileVersion,
      createFolder,
      deleteFolder,
      renameFolder,
      moveFolder,
      navigateToFolder,
      selectFile,
      selectMultipleFiles,
      clearSelection,
      searchFiles,
      setFilter,
      setSortOption,
      shareFiles,
      getSharedFiles,
      downloadFiles,
      addTags,
      removeTags,
      cancelUpload,
      retryUpload,
      clearCompletedUploads,
    ]
  );

  return (
    <FileContext.Provider value={contextValue}>
      {children}
    </FileContext.Provider>
  );
}