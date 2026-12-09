import { useEffect, useRef } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useLanguage } from '../context/LanguageContext';

export const TOUR_STORAGE_KEY = 'urbanStayTourSeen';

/**
 * Spotlight coach-mark onboarding tour shown once on a user's first visit.
 * Dismissing via Skip, close, Escape, overlay, or completing permanently stores the flag.
 */
const OnboardingTour = ({ ready = true }) => {
  const { t, language } = useLanguage();
  const driverRef = useRef(null);
  const tRef = useRef(t);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    if (!ready) return undefined;
    if (localStorage.getItem(TOUR_STORAGE_KEY) === 'true') return undefined;

    const timer = setTimeout(() => {
      if (localStorage.getItem(TOUR_STORAGE_KEY) === 'true') return;

      const tr = tRef.current;
      const markSeen = () => {
        localStorage.setItem(TOUR_STORAGE_KEY, 'true');
      };

      const candidates = [
        {
          selector: '[data-tour="search-bar"]',
          title: tr('tour.searchTitle'),
          description: tr('tour.searchDesc'),
          side: 'bottom'
        },
        {
          selector: '[data-tour="filter-panel"]',
          title: tr('tour.filterTitle'),
          description: tr('tour.filterDesc'),
          side: 'bottom'
        },
        {
          selector: '[data-tour="property-card"]',
          title: tr('tour.cardTitle'),
          description: tr('tour.cardDesc'),
          side: 'top'
        },
        {
          selector: '[data-tour="favorite-btn"]',
          title: tr('tour.favoriteTitle'),
          description: tr('tour.favoriteDesc'),
          side: 'left'
        },
        {
          selector: '[data-tour="lang-toggle"]',
          title: tr('tour.langTitle'),
          description: tr('tour.langDesc'),
          side: 'bottom'
        },
        {
          selector: '[data-tour="login-btn"]',
          title: tr('tour.loginTitle'),
          description: tr('tour.loginDesc'),
          side: 'bottom'
        }
      ];

      const steps = candidates
        .filter((item) => Boolean(document.querySelector(item.selector)))
        .map((item) => ({
          element: item.selector,
          popover: {
            title: item.title,
            description: item.description,
            side: item.side,
            align: 'center'
          }
        }));

      if (steps.length === 0) return;

      const driverInstance = driver({
        showProgress: true,
        animate: true,
        smoothScroll: true,
        allowClose: true,
        overlayColor: '#0b1320',
        overlayOpacity: 0.72,
        stagePadding: 8,
        stageRadius: 14,
        popoverClass: 'luxury-tour-popover',
        showButtons: ['next'],
        nextBtnText: tr('tour.next'),
        doneBtnText: tr('tour.getStarted'),
        skipMissingElement: true,
        allowKeyboardControl: true,
        onPopoverRender: (popover, { driver: drv }) => {
          if (!popover.footerButtons.querySelector('.driver-popover-skip-btn')) {
            const skipBtn = document.createElement('button');
            skipBtn.type = 'button';
            skipBtn.className = 'driver-popover-skip-btn';
            skipBtn.textContent = tr('tour.skip');
            skipBtn.setAttribute('aria-label', tr('tour.skipAria'));
            skipBtn.addEventListener('click', () => {
              markSeen();
              drv.destroy();
            });
            popover.footerButtons.prepend(skipBtn);
          }
        },
        onDestroyStarted: (_el, _step, { driver: drv }) => {
          markSeen();
          drv.destroy();
        },
        onDestroyed: () => {
          markSeen();
        },
        steps
      });

      driverRef.current = driverInstance;
      driverInstance.drive();
    }, 550);

    return () => {
      clearTimeout(timer);
      if (driverRef.current?.isActive()) {
        driverRef.current.destroy();
      }
      driverRef.current = null;
    };
  }, [ready, language]);

  return null;
};

export default OnboardingTour;
