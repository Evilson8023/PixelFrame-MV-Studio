import React, { useEffect } from 'react';
import { Download, RotateCcw, Trash2, X } from 'lucide-react';
import {
  formatBitrateMbps,
  formatFileSize,
  type ExportHistoryItem,
  type ExportSettings,
} from '../engine/exportConfig';
import { formatTimestamp } from '../engine/timelineMath';

interface ExportHistoryModalProps {
  isOpen: boolean;
  history: ExportHistoryItem[];
  onClose: () => void;
  onDownloadItem: (item: ExportHistoryItem) => void;
  onRetryItem: (settings: ExportSettings) => void;
  onClearHistory: () => void;
  onStartNewExport: () => void;
}

export const ExportHistoryModal: React.FC<ExportHistoryModalProps> = ({
  isOpen,
  history,
  onClose,
  onDownloadItem,
  onRetryItem,
  onClearHistory,
  onStartNewExport,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#121722] border border-slate-700 rounded-lg shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="history-modal-title"
              className="text-sm font-semibold text-slate-100"
            >
              快速下载历史
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              回顾本次会话中的像素 MV 渲染任务，支持一键重新下载或以原参数重试渲染
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭快速下载历史"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[420px] overflow-y-auto flex flex-col gap-2.5">
          {history.length === 0 ? (
            <div className="py-10 px-4 text-center border border-dashed border-slate-800 rounded-md flex flex-col items-center gap-3">
              <p className="text-xs text-slate-400">
                暂无导出渲染记录。完成一次视频导出后，可在此快速下载或重试渲染。
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartNewExport();
                }}
                className="px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                新建导出任务
              </button>
            </div>
          ) : (
            history.map((item) => {
              const isCompleted = item.status === 'completed' && Boolean(item.blobUrl);
              const statusText =
                item.status === 'completed'
                  ? '已完成'
                  : item.status === 'cancelled'
                    ? '已取消'
                    : '失败';
              const statusColor =
                item.status === 'completed'
                  ? 'text-emerald-400'
                  : item.status === 'cancelled'
                    ? 'text-slate-400'
                    : 'text-red-400';

              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-md bg-[#0B0E14] border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-100 truncate">
                        {item.title}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className={`font-medium shrink-0 ${statusColor}`}>
                        {statusText}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular text-slate-400">
                      <span>{item.resolution}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBitrateMbps(item.videoBitsPerSecond)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimestamp(item.duration)}</span>
                      {item.fileSizeBytes > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatFileSize(item.fileSizeBytes)}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{item.createdAtLabel}</span>
                    </div>

                    {item.errorMessage && (
                      <div className="mt-1 text-[11px] text-red-300 truncate">
                        {item.errorMessage}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isCompleted && (
                      <button
                        type="button"
                        onClick={() => onDownloadItem(item)}
                        aria-label={`重新下载 ${item.fileName}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>下载</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRetryItem(item.settings);
                      }}
                      aria-label={`重试渲染 ${item.title}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-amber-500/60 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>重试</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 flex items-center justify-between bg-[#0B0E14]/50">
          {history.length > 0 ? (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>清空历史</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
