import { useEffect, useState } from 'react';

const images = [
  '/images/hostel1.jpeg',
  '/images/hostel2.jpeg',
  '/images/hostel3.jpeg',
  '/images/hostel4.jpeg',
  '/images/hostel5.jpeg',
  '/images/hostel6.jpeg',
  '/images/hostel7.jpeg',
  '/images/hostel8.jpeg'
];

const ImageCarousel = () => {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % images.length);
    }, 3000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div
      className="carousel-container"
      style={{
        width: '100%',
        height: '100%',
        minHeight: 'inherit',
        position: 'relative',
        borderRadius: '22px',
        overflow: 'hidden',
        boxShadow: '0 22px 44px rgba(0, 0, 0, 0.35)',
        border: '1px solid rgba(200, 155, 75, 0.35)'
      }}
    >
      {images.map((img, index) => (
        <div
          key={img}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: index === currentIndex ? 1 : 0,
            transition: 'opacity 1s ease-in-out',
            zIndex: index === currentIndex ? 1 : 0
          }}
        >
          <img
            src={img}
            alt={`Residence showcase ${index + 1}`}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover'
            }}
          />
        </div>
      ))}

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(to top, rgba(11, 19, 32, 0.56) 0%, rgba(11, 19, 32, 0.08) 45%, transparent 100%)',
          pointerEvents: 'none',
          zIndex: 2
        }}
      />

      <div
        style={{
          position: 'absolute',
          bottom: '18px',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: '8px',
          zIndex: 3
        }}
      >
        {images.map((_, index) => (
          <button
            key={index}
            type="button"
            aria-label={`Slide ${index + 1}`}
            onClick={() => setCurrentIndex(index)}
            style={{
              width: index === currentIndex ? '26px' : '8px',
              height: '8px',
              borderRadius: '999px',
              border: 'none',
              padding: 0,
              background: index === currentIndex ? '#e0ba72' : 'rgba(255, 255, 255, 0.55)',
              transition: 'all 0.3s ease',
              cursor: 'pointer'
            }}
          />
        ))}
      </div>
    </div>
  );
};

export default ImageCarousel;
