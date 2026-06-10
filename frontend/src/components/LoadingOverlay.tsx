export default function LoadingOverlay({ bookTitle }: { bookTitle: string }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 animate-fade-in">
      <div className="panel px-8 py-6 text-center">
        <div className="spinner mx-auto mb-4" />
        <p className="eyebrow mb-2">Reading map</p>
        <p className="text-caption text-text-secondary">正在整理《{bookTitle}》...</p>
      </div>
    </div>
  )
}
