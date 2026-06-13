import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  FileText,
  File,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Shield,
  Zap,
  Brain,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import GlassCard from '../components/ui/GlassCard';
import Button from '../components/ui/Button';
import { validateTenderFile } from '../services/tender/docExtractionService';
import { runTenderPipeline } from '../services/tender/tenderPipelineService';

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  status: 'validating' | 'uploading' | 'extracting' | 'analyzing' | 'saving' | 'complete' | 'error';
  progress: number;
  errorMessage?: string;
  successMessage?: string;
}

const PHASE_LABELS: Record<UploadedFile['status'], string> = {
  validating: 'Validating file…',
  uploading: 'Uploading to storage…',
  extracting: 'Extracting text…',
  analyzing: 'AI analysis in progress…',
  saving: 'Saving results…',
  complete: 'Analysis complete',
  error: 'Processing failed',
};

const acceptedTypes = [
  { ext: '.pdf', label: 'PDF' },
  { ext: '.docx', label: 'DOCX' },
  { ext: '.doc', label: 'DOC' },
];

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

export default function UploadTenderPage() {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileStoreRef = useRef<Map<string, File>>(new Map());
  const navigate = useNavigate();

  const updateFile = useCallback(
    (id: string, patch: Partial<UploadedFile>) =>
      setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f))),
    [],
  );

  const processFile = useCallback(
    async (file: File, fileId: string) => {
      updateFile(fileId, { status: 'validating', progress: 5 });
      const validationError = validateTenderFile(file);
      if (validationError) {
        updateFile(fileId, { status: 'error', errorMessage: validationError, progress: 0 });
        return;
      }

      try {
        updateFile(fileId, { status: 'uploading', progress: 15 });
        updateFile(fileId, { status: 'extracting', progress: 35 });
        updateFile(fileId, { status: 'analyzing', progress: 55 });

        const result = await runTenderPipeline(file);
        
        // Save to active project selection
        localStorage.setItem('selected_project_id', result.projectId);

        updateFile(fileId, { status: 'saving', progress: 85 });


        updateFile(fileId, {
          status: 'complete',
          progress: 100,
          successMessage: `Saved · ${result.matchStats.overallScore}% match · ${result.winProbability}% win probability`,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'An unexpected error occurred';
        console.error('[Upload] Pipeline error:', err);
        updateFile(fileId, { status: 'error', progress: 0, errorMessage: message });
      }
    },
    [updateFile],
  );

  const handleFiles = useCallback(
    (fileList: FileList | File[]) => {
      Array.from(fileList).forEach((file) => {
        const fileId = generateId();
        fileStoreRef.current.set(fileId, file);
        setFiles((prev) => [
          ...prev,
          {
            id: fileId,
            name: file.name,
            size: file.size,
            type: file.type,
            status: 'validating',
            progress: 0,
          },
        ]);
        processFile(file, fileId);
      });
    },
    [processFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
    },
    [handleFiles],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.length) {
        handleFiles(e.target.files);
        e.target.value = '';
      }
    },
    [handleFiles],
  );

  const removeFile = useCallback((id: string) => {
    fileStoreRef.current.delete(id);
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const retryFile = useCallback(
    (id: string) => {
      const file = fileStoreRef.current.get(id);
      if (!file) {
        removeFile(id);
        return;
      }
      updateFile(id, { status: 'validating', progress: 0, errorMessage: undefined });
      processFile(file, id);
    },
    [processFile, removeFile, updateFile],
  );

  const hasFiles = files.length > 0;
  const isProcessing = files.some((f) =>
    ['validating', 'uploading', 'extracting', 'analyzing', 'saving'].includes(f.status),
  );
  const allComplete = hasFiles && files.every((f) => f.status === 'complete');
  const completedCount = files.filter((f) => f.status === 'complete').length;
  const errorCount = files.filter((f) => f.status === 'error').length;

  const getFileIcon = (type: string, name: string) => {
    const isPDF = type.includes('pdf') || name.endsWith('.pdf');
    return isPDF ? (
      <FileText className="w-5 h-5 text-red-400" />
    ) : (
      <File className="w-5 h-5 text-blue-400" />
    );
  };

  const getStatusIcon = (status: UploadedFile['status']) => {
    switch (status) {
      case 'validating':
      case 'uploading':
      case 'extracting':
      case 'analyzing':
      case 'saving':
        return <Loader2 className="w-5 h-5 text-primary animate-spin" />;
      case 'complete':
        return <CheckCircle2 className="w-5 h-5 text-success" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-error" />;
      default:
        return null;
    }
  };

  const getProgressColor = (status: UploadedFile['status']) => {
    if (status === 'complete') return 'from-emerald-500 to-green-400';
    if (status === 'error') return 'from-red-500 to-rose-400';
    if (status === 'analyzing') return 'from-violet-500 to-blue-500';
    return 'from-blue-500 to-cyan-400';
  };

  return (
    <PageLayout title="Upload Tender" subtitle="Upload your tender documents for AI-powered analysis">
      <div className="max-w-4xl mx-auto space-y-6">
        <GlassCard delay={0}>
          <motion.div
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            animate={{
              scale: isDragging ? 1.02 : 1,
              borderColor: isDragging ? 'rgba(59, 130, 246, 0.6)' : 'rgba(255, 255, 255, 0.08)',
            }}
            className={`relative border-2 border-dashed rounded-xl p-12 text-center transition-all ${
              isDragging ? 'bg-primary/5' : ''
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              multiple
              onChange={handleInputChange}
              className="hidden"
            />

            <motion.div animate={{ y: isDragging ? -10 : 0 }} className="relative z-10">
              <motion.div
                animate={isDragging ? { scale: [1, 1.1, 1], rotate: [0, -5, 5, 0] } : {}}
                transition={{ repeat: Infinity, duration: 0.8 }}
                className="w-20 h-20 mx-auto mb-6 rounded-2xl gradient-primary flex items-center justify-center shadow-glow"
              >
                <Upload className="w-10 h-10 text-white" />
              </motion.div>

              <h3 className="text-xl font-semibold text-foreground mb-2">
                {isDragging ? 'Drop files here' : 'Drag & drop your tender documents'}
              </h3>
              <p className="text-muted-foreground mb-6">
                or click the button below to browse from your computer
              </p>

              <button
                type="button"
                className="btn-upload-3d mx-auto mb-6"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
              >
                <Upload className="w-5 h-5" />
                Browse &amp; Upload Files
              </button>

              <div className="flex items-center justify-center gap-3">
                {acceptedTypes.map((type) => (
                  <div
                    key={type.ext}
                    className="px-3 py-1.5 rounded-lg bg-muted/50 text-sm text-muted-foreground border border-border/50"
                  >
                    {type.label}
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-4">Maximum file size: 50 MB per file</p>
            </motion.div>
          </motion.div>
        </GlassCard>

        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: Brain, label: 'Enhanced AI Analysis', desc: 'DeepSeek-powered extraction', color: 'text-violet-400' },
            { icon: Shield, label: 'Secure Pipeline', desc: 'Encrypted storage & transfer', color: 'text-emerald-400' },
            { icon: Zap, label: 'Instant Processing', desc: 'Results in under 2 minutes', color: 'text-amber-400' },
          ].map(({ icon: Icon, label, desc, color }) => (
            <div
              key={label}
              className="p-4 rounded-xl bg-muted/20 border border-border/30 flex items-center gap-3"
            >
              <Icon className={`w-5 h-5 flex-shrink-0 ${color}`} />
              <div>
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <AnimatePresence mode="popLayout">
          {hasFiles && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-foreground">Files ({files.length})</h3>
                <div className="flex items-center gap-3 text-sm">
                  {completedCount > 0 && (
                    <span className="flex items-center gap-1.5 text-success">
                      <CheckCircle2 className="w-4 h-4" />
                      {completedCount} complete
                    </span>
                  )}
                  {errorCount > 0 && (
                    <span className="flex items-center gap-1.5 text-error">
                      <AlertCircle className="w-4 h-4" />
                      {errorCount} failed
                    </span>
                  )}
                  {isProcessing && (
                    <span className="flex items-center gap-1.5 text-primary">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing…
                    </span>
                  )}
                </div>
              </div>

              {files.map((file, index) => (
                <motion.div
                  key={file.id}
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <GlassCard>
                    <div className="flex items-start gap-4">
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          file.status === 'complete'
                            ? 'bg-success/10'
                            : file.status === 'error'
                            ? 'bg-error/10'
                            : 'bg-primary/10'
                        }`}
                      >
                        {getFileIcon(file.type, file.name)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <p className="font-medium text-foreground truncate pr-2">{file.name}</p>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {file.status === 'error' && (
                              <button
                                onClick={() => retryFile(file.id)}
                                className="p-1 rounded-lg hover:bg-muted/50 transition-colors"
                                title="Retry upload"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-muted-foreground" />
                              </button>
                            )}
                            <button
                              onClick={() => removeFile(file.id)}
                              className="p-1 rounded-lg hover:bg-muted/50 transition-colors"
                            >
                              <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm text-muted-foreground">{formatFileSize(file.size)}</p>
                          <span
                            className={`text-xs font-medium ${
                              file.status === 'complete'
                                ? 'text-success'
                                : file.status === 'error'
                                ? 'text-error'
                                : 'text-primary'
                            }`}
                          >
                            {PHASE_LABELS[file.status]}
                          </span>
                        </div>

                        {file.status !== 'error' && (
                          <div className="h-1.5 bg-muted/50 rounded-full overflow-hidden mb-2">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${file.progress}%` }}
                              transition={{ duration: 0.4, ease: 'easeOut' }}
                              className={`h-full rounded-full bg-gradient-to-r ${getProgressColor(file.status)}`}
                            />
                          </div>
                        )}

                        {file.status === 'error' && file.errorMessage && (
                          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-error/10 border border-error/20 mt-1">
                            <AlertTriangle className="w-4 h-4 text-error flex-shrink-0 mt-0.5" />
                            <p className="text-xs text-error leading-relaxed">{file.errorMessage}</p>
                          </div>
                        )}

                        {file.status === 'complete' && file.successMessage && (
                          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-success/10 border border-success/20 mt-1">
                            <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0 mt-0.5" />
                            <p className="text-xs text-success leading-relaxed">{file.successMessage}</p>
                          </div>
                        )}
                      </div>

                      <div className="flex-shrink-0 mt-1">{getStatusIcon(file.status)}</div>
                    </div>
                  </GlassCard>
                </motion.div>
              ))}

              <motion.div className="flex items-center justify-between pt-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="text-sm text-muted-foreground">
                  {isProcessing ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                      Please wait while files are being processed…
                    </span>
                  ) : allComplete ? (
                    <span className="flex items-center gap-2 text-success">
                      <CheckCircle2 className="w-4 h-4" />
                      All files processed successfully
                    </span>
                  ) : errorCount === files.length ? (
                    <span className="flex items-center gap-2 text-error">
                      <AlertCircle className="w-4 h-4" />
                      All files failed. Use retry or upload again.
                    </span>
                  ) : (
                    <span className="flex items-center gap-2 text-warning">
                      <AlertTriangle className="w-4 h-4" />
                      {errorCount} failed — {completedCount} processed
                    </span>
                  )}
                </div>

                <Button
                  onClick={() => navigate('/analysis')}
                  disabled={isProcessing || completedCount === 0}
                  className="gap-2"
                >
                  Continue to Analysis
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <GlassCard delay={0.2}>
          <h3 className="text-lg font-semibold text-foreground mb-4">Upload Guidelines</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                title: 'Supported Formats',
                description: 'PDF, DOCX, and DOC files are supported. Scanned documents should be OCR-processed for best results.',
              },
              {
                title: 'File Size',
                description: 'Maximum 50 MB per file. For larger documents, split into sections before uploading.',
              },
              {
                title: 'Content Requirements',
                description: 'Include all tender requirements, evaluation criteria, scope of work, and submission guidelines for best AI extraction.',
              },
              {
                title: 'Processing Time',
                description: 'AI analysis typically completes in under 2 minutes. Complex documents may take slightly longer.',
              },
            ].map((item, index) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + index * 0.1 }}
                className="p-4 rounded-lg bg-muted/30 border border-border/30"
              >
                <h4 className="font-medium text-foreground mb-1">{item.title}</h4>
                <p className="text-sm text-muted-foreground">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </GlassCard>
      </div>
    </PageLayout>
  );
}
