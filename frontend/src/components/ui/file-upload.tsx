'use client';

import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, File, X, AlertCircle, CheckCircle, Image as ImageIcon, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { formatFileSize } from '@/lib/utils';

interface FileWithPreview extends File {
  preview?: string;
  id?: string;
}

interface FileUploadProps {
  onFilesChange?: (files: File[]) => void;
  maxFiles?: number;
  maxSize?: number; // in bytes
  acceptedFileTypes?: string[];
  className?: string;
  error?: string;
  disabled?: boolean;
}

export function FileUpload({
  onFilesChange,
  maxFiles = 5,
  maxSize = 5 * 1024 * 1024, // 5MB default
  acceptedFileTypes = ['image/*', '.pdf', '.doc', '.docx'],
  className,
  error,
  disabled = false,
}: FileUploadProps) {
  const t = useTranslations('files');
  const [files, setFiles] = useState<FileWithPreview[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    // Handle rejected files
    if (rejectedFiles.length > 0) {
      const errors: Record<string, string> = {};
      rejectedFiles.forEach(({ file, errors: fileErrors }) => {
        const errorMessages = fileErrors.map((error: any) => {
          switch (error.code) {
            case 'file-too-large':
              return t('tooLarge');
            case 'file-invalid-type':
              return t('invalidType');
            case 'too-many-files':
              return t('tooMany');
            default:
              return t('uploadErrorGeneric');
          }
        }).join(', ');
        errors[file.name] = errorMessages;
      });
      setUploadErrors(prev => ({ ...prev, ...errors }));
    }

    // Handle accepted files
    if (acceptedFiles.length > 0) {
      const newFiles: FileWithPreview[] = acceptedFiles.map((file) => {
        const fileWithId = Object.assign(file, {
          id: `${Date.now()}-${Math.random().toString(36).substring(7)}`,
          preview: file.type.startsWith('image/')
            ? URL.createObjectURL(file)
            : '',
        }) as FileWithPreview;
        return fileWithId;
      });

      setFiles(prev => {
        const updatedFiles = [...prev, ...newFiles].slice(0, maxFiles);
        onFilesChange?.(updatedFiles);
        return updatedFiles;
      });

      // Simulate upload progress for demo
      newFiles.forEach((file) => {
        if (file.id) {
          simulateUpload(file.id);
        }
      });
    }
  }, [maxFiles, onFilesChange, t]);

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: acceptedFileTypes.reduce((acc, type) => {
      acc[type] = [];
      return acc;
    }, {} as Record<string, string[]>),
    maxSize,
    maxFiles,
    disabled,
  });

  // Simulate upload progress
  const simulateUpload = useCallback((fileId: string) => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 30;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
      }
      setUploadProgress(prev => ({ ...prev, [fileId]: progress }));
    }, 500);
  }, []);

  const removeFile = useCallback((fileId: string) => {
    setFiles(prev => {
      const updatedFiles = prev.filter(file => file.id !== fileId);
      onFilesChange?.(updatedFiles);
      return updatedFiles;
    });
    setUploadProgress(prev => {
      const { [fileId]: removed, ...rest } = prev;
      return rest;
    });
    setUploadErrors(prev => {
      const { [fileId]: removed, ...rest } = prev;
      return rest;
    });
  }, [onFilesChange]);

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) {
      return <ImageIcon className="h-4 w-4" />;
    }
    return <FileText className="h-4 w-4" />;
  };

  return (
    <div className={cn('w-full', className)}>
      {/* Upload Area */}
      <div
        {...getRootProps()}
        className={cn(
          'relative border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors',
          isDragActive && !isDragReject && 'border-primary bg-primary/5',
          isDragReject && 'border-destructive bg-destructive/5',
          disabled && 'opacity-50 cursor-not-allowed',
          error && 'border-destructive',
          !isDragActive && !error && 'border-gray-300 hover:border-gray-400'
        )}
      >
        <input {...getInputProps()} />
        
        <div className="space-y-4">
          <div className="mx-auto w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
            <Upload className="h-6 w-6 text-gray-600" />
          </div>
          
          <div>
            <h3 className="text-lg font-medium text-gray-900">
              {isDragActive ? t('dropActive') : t('uploadTitle')}
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              {t('clickOrDrag')}
            </p>
          </div>
          
          <div className="text-xs text-gray-500 space-y-1">
            <div>
              {t('supported')} {acceptedFileTypes.join(', ')}
            </div>
            <div>
              {t('maxSize')} {formatFileSize(maxSize)}
            </div>
            <div>
              {t('maxFiles')} {maxFiles}
            </div>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mt-2 flex items-center space-x-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {/* File List */}
      {files.length > 0 && (
        <div className="mt-4 space-y-3">
          <h4 className="text-sm font-medium text-gray-900">
            {t('uploadedFiles')}
            ({files.length}/{maxFiles})
          </h4>
          
          <div className="space-y-2">
            {files.map((file) => (
              <div
                key={file.id}
                className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg border"
              >
                {/* File Icon/Preview */}
                <div className="flex-shrink-0">
                  {file.preview ? (
                    <img
                      src={file.preview}
                      alt={file.name}
                      className="h-10 w-10 object-cover rounded"
                      onLoad={() => URL.revokeObjectURL(file.preview!)}
                    />
                  ) : (
                    <div className="h-10 w-10 bg-gray-200 rounded flex items-center justify-center">
                      {getFileIcon(file)}
                    </div>
                  )}
                </div>
                
                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {file.name}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFile(file.id!)}
                      className="h-6 w-6 p-0 hover:bg-red-100 hover:text-red-600"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                  
                  <p className="text-xs text-gray-500">
                    {formatFileSize(file.size)}
                  </p>
                  
                  {/* Upload Progress */}
                  {file.id && uploadProgress[file.id] !== undefined && (() => {
                    const progress = uploadProgress[file.id!]!;
                    return (
                    <div className="mt-2">
                      {progress < 100 ? (
                        <div className="space-y-1">
                          <Progress value={progress} className="h-1" />
                          <p className="text-xs text-gray-500">
                            {Math.round(progress)}% {t('uploaded')}
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-1 text-xs text-green-600">
                          <CheckCircle className="h-3 w-3" />
                          <span>{t('uploadComplete')}</span>
                        </div>
                      )}
                    </div>
                    );
                  })()}
                  
                  {/* Upload Error */}
                  {file.id && uploadErrors[file.id] && (
                    <div className="mt-1 flex items-center space-x-1 text-xs text-destructive">
                      <AlertCircle className="h-3 w-3" />
                      <span>{uploadErrors[file.id]}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}