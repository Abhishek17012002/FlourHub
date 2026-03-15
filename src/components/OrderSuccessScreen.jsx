import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import Confetti from 'react-confetti';
import { Clock } from 'lucide-react';
import './OrderSuccessScreen.css';

const PROCESSING_TEXTS = [
  "Processing your order...",
  "Confirming payment...",
  "Sending order to merchant...",
  "Almost there..."
];

/**
 * OrderSuccessScreen Component
 * 
 * Props:
 * - orderId (string): e.g. "FH-129384"
 * - items (array): [{ name: string, quantity: number, price: number }]
 * - totalAmount (number): e.g. 850
 * - estimatedTime (string): e.g. "35-45 mins"
 * - merchantName (string): e.g. "Sri Lakshmi Flour Mill"
 * - onTrackOrder (function): callback for primary action
 * - onContinueShopping (function): callback for secondary action
 */
const OrderSuccessScreen = ({
  orderId,
  items,
  totalAmount,
  estimatedTime,
  merchantName,
  onTrackOrder,
  onContinueShopping
}) => {
  const [phase, setPhase] = useState('processing'); // 'processing' | 'success'
  const [processingTextIndex, setProcessingTextIndex] = useState(0);
  const [windowDimensions] = useState({ 
    width: window.innerWidth, 
    height: window.innerHeight 
  });

  // Cycle processing texts every 500ms
  useEffect(() => {
    const textInterval = setInterval(() => {
      setProcessingTextIndex((prev) => (prev + 1) % PROCESSING_TEXTS.length);
    }, 500);

    // Switch to success phase after ~2 seconds
    const phaseTimeout = setTimeout(() => {
      setPhase('success');
      clearInterval(textInterval);
    }, 2000);

    return () => {
      clearInterval(textInterval);
      clearTimeout(phaseTimeout);
    };
  }, []);

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  };

  return (
    <div className="order-success-overlay" aria-live="polite">
      {/* Confetti - only show inside success phase initially */}
      {phase === 'success' && (
        <Confetti 
          width={windowDimensions.width} 
          height={windowDimensions.height} 
          recycle={false} 
          numberOfPieces={300}
          gravity={0.15}
        />
      )}

      <AnimatePresence mode="wait">
        {phase === 'processing' ? (
          <motion.div
            key="processing-card"
            className="order-success-content justify-center"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.3 }}
          >
            <div className="processing-state">
              <div className="processing-spinner"></div>
              <div className="processing-text-wrapper">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={processingTextIndex}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="processing-text"
                  >
                    {PROCESSING_TEXTS[processingTextIndex]}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="success-card"
            className="order-success-content"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <div className="success-state">
              {/* Checkmark Icon Animation */}
              <motion.div 
                className="success-icon-container"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.1 }}
              >
                <svg className="checkmark-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <motion.path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.5, delay: 0.3, ease: "easeInOut" }}
                  />
                </svg>
              </motion.div>

              <motion.h1 
                className="success-headline"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.4 }}
              >
                Order Placed Successfully!
              </motion.h1>

              <motion.p 
                className="success-message"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.5 }}
              >
                Thank you for your order. The merchant will start preparing it shortly.
              </motion.p>

              {/* Order Details */}
              <motion.div 
                className="order-details-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.6 }}
              >
                <div className="order-meta">
                  <span>Order ID: #{orderId}</span>
                  <span className="merchant-name">{merchantName}</span>
                </div>

                <ul className="items-list">
                  {items.map((item, idx) => (
                    <li key={idx} className="item-row">
                      <span className="item-qty">{item.quantity}x</span>
                      <span className="item-name">{item.name}</span>
                      {item.price && (
                        <span className="item-price">{formatCurrency(item.price * item.quantity)}</span>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="order-total-row">
                  <span>Total</span>
                  <span className="total-price">{formatCurrency(totalAmount)}</span>
                </div>

                <div className="delivery-eta">
                  <Clock size={16} />
                  <span>Estimated delivery: {estimatedTime}</span>
                </div>
              </motion.div>

              {/* Actions */}
              <motion.div 
                className="action-buttons"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.7 }}
              >
                <button className="btn-primary" onClick={onTrackOrder}>
                  Track Order
                </button>
                <button className="btn-secondary" onClick={onContinueShopping}>
                  Continue Shopping
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default OrderSuccessScreen;
