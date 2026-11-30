import { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { verifyOTP, resendOTP } from '../services/api';
import { useAuth } from '../context/AuthContext';

const VerifyOTP = () => {
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60); // 60 seconds countdown
  
  const location = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();
  
  const email = location.state?.email || sessionStorage.getItem('pendingVerifyEmail');

  useEffect(() => {
    if (!email) {
      navigate('/register');
    }
  }, [email, navigate]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timerId = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(timerId);
    }
  }, [timeLeft]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await verifyOTP({ email, otp });
      if (response.data.success) {
        sessionStorage.removeItem('pendingVerifyEmail');
        toast.success(response.data.message || 'Account verified successfully!');
        // Auto-login the user and redirect to dashboard
        login(response.data.token, response.data.owner);
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed. Please check your OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);

    try {
      const response = await resendOTP({ email });
      if (response.data.success) {
        if (response.data.emailSent === false) {
          toast(response.data.message, { icon: '⚠️' });
        } else {
          toast.success(response.data.message || 'A new OTP has been sent.');
        }
        setTimeLeft(60); // Reset the timer
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h2>Verify Your Email</h2>
          <p>
            We've sent a 6-digit code to <strong>{email}</strong>
          </p>
        </div>
        
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="otp">Enter Verification Code</label>
            <input 
              id="otp"
              type="text" 
              inputMode="numeric"
              className="form-input otp-input"
              
              value={otp} 
              onChange={(e) => setOtp(e.target.value)} 
              required 
              maxLength="6"
              pattern="\d{6}"
              title="Please enter a 6 digit number"
              autoFocus
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Verifying...' : 'Verify & Continue'}
          </button>
        </form>

        <div className="resend-section">
          {timeLeft > 0 ? (
            <span className="timer-badge">
              ⏳ Resend available in {timeLeft}s
            </span>
          ) : (
            <button 
              type="button" 
              className="btn-resend"
              onClick={handleResend} 
              disabled={resending} 
            >
              {resending ? 'Sending OTP...' : '🔄 Resend Code'}
            </button>
          )}
        </div>

        <div className="auth-footer">
          Entered wrong email? <Link to="/register">Register again</Link>
        </div>
      </div>
    </div>
  );
};

export default VerifyOTP;
