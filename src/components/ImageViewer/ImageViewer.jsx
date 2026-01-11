import React from 'react';
import './ImageViewer.css';

const ImageViewer = ({ imageUrl, isOpen, onClose, altText = "Image", mediaType = "image" }) => {
  if (!isOpen || !imageUrl) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  React.useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden'; // Prevent background scrolling
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  return (
    <div className="image-viewer-overlay" onClick={handleBackdropClick}>
      <div className="image-viewer-container">
        <button className="image-viewer-close" onClick={onClose}>
          ✕
        </button>
        {mediaType === "video" ? (
          <video 
            src={imageUrl} 
            className="image-viewer-media"
            controls
            autoPlay
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <img 
            src={imageUrl} 
            alt={altText}
            className="image-viewer-media"
            onClick={(e) => e.stopPropagation()}
          />
        )}
        <div className="image-viewer-controls">
          <button className="image-viewer-download" onClick={() => {
            const link = document.createElement('a');
            link.href = imageUrl;
            link.download = mediaType === "video" ? 'video' : 'image';
            link.click();
          }}>
            Download {mediaType === "video" ? "Video" : "Image"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImageViewer;