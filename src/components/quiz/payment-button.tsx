'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import type { UserData } from '@/lib/types';
import { RAZORPAY_KEY_ID } from '@/lib/constants';
import type { CourseType, PurchasableExamCode } from '@/lib/subscriptions/course-catalog';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface PaymentButtonProps {
  user: UserData;
  amount: number;
  planType: string;
  packageName?: string;
  courseType?: CourseType;
  exams?: PurchasableExamCode[];
  isUpgrade?: boolean;
  label?: string;
  disabled?: boolean;
  onPaymentSuccess: (details: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
    planType: string;
  }) => void;
  onPaymentError: (error: string) => void;
}

export default function PaymentButton({
  user,
  amount,
  planType,
  packageName,
  courseType,
  exams,
  isUpgrade,
  label,
  disabled,
  onPaymentSuccess,
  onPaymentError,
}: PaymentButtonProps) {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!window.Razorpay && !document.getElementById('razorpay-checkout-js-dynamic')) {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.id = 'razorpay-checkout-js-dynamic';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  const createOrder = async () => {
    setLoading(true);

    if (!window.Razorpay) {
      const loaded = await new Promise<boolean>((resolve) => {
        const existingScript = document.getElementById('razorpay-checkout-js-dynamic');
        if (existingScript) {
          existingScript.addEventListener('load', () => resolve(true));
          existingScript.addEventListener('error', () => resolve(false));
        } else {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.id = 'razorpay-checkout-js-dynamic';
          script.async = true;
          script.onload = () => resolve(true);
          script.onerror = () => resolve(false);
          document.body.appendChild(script);
        }
      });

      if (!loaded || !window.Razorpay) {
        toast({
          title: 'Payment Gateway Error',
          description: 'Failed to load the payment gateway. Please check your internet connection and try again.',
          variant: 'destructive',
        });
        setLoading(false);
        return;
      }
    }

    try {
      const response = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.uid,
          packageId: planType,
          planType,
          ...(isUpgrade ? { isUpgrade: true } : {}),
          ...(courseType && exams ? { courseType, exams } : {}),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create payment order.');
      }

      const order = await response.json();
      const description = packageName || order.packageName || 'Anjalkaran Academy Course';

      const options = {
        key: RAZORPAY_KEY_ID,
        amount: order.amount,
        currency: order.currency,
        name: 'Anjalkaran Academy',
        description,
        order_id: order.id,
        handler: function (response: any) {
          onPaymentSuccess({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
            planType,
          });
        },
        prefill: {
          name: user.name,
          email: user.email,
          contact: user.phone || '',
        },
        notes: {
          userId: user.uid,
          planType,
          packageId: planType,
        },
        theme: {
          color: '#D62927',
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.on('payment.failed', function (response: any) {
        const errorMessage = response.error?.description || 'Payment failed.';
        toast({ title: 'Payment Failed', description: errorMessage, variant: 'destructive' });
        onPaymentError(errorMessage);
        setLoading(false);
      });
      paymentObject.open();
    } catch (error: any) {
      const errorMessage = error.message || 'Could not initiate the payment process.';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
      onPaymentError(errorMessage);
      setLoading(false);
    }
  };

  return (
    <Button
      onClick={createOrder}
      disabled={loading || disabled}
      className="w-full bg-[#D62927] hover:bg-[#b51f1d] text-white font-bold text-base h-12 rounded-xl"
      size="lg"
    >
      {loading ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        label || `Pay ₹${amount.toLocaleString('en-IN')}`
      )}
    </Button>
  );
}
