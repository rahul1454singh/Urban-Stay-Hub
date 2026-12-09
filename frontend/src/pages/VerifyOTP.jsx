import { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { verifyOTP, resendOTP } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const VerifyOTP = () => {
  const { t } = useLanguage();
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);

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
    return undefined;
  }, [timeLeft]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await verifyOTP({ email, otp });
      if (response.data.success) {
        sessionStorage.removeItem('pendingVerifyEmail');
        toast.success(response.data.message || t('auth.verifySuccess'));
        login(response.data.token, response.data.owner);
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('auth.verifyError'));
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
          toast.success(response.data.message || t('auth.resendSuccess'));
        }
        setTimeLeft(60);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('auth.resendError'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h2>{t('auth.verifyTitle')}</h2>
          <p>
            {t('auth.verifySubtitle')} <strong>{email}</strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="otp">{t('auth.enterOtp')}</label>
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
              autoFocus
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? t('auth.verifying') : t('auth.verifyBtn')}
          </button>
        </form>

        <div className="resend-section">
          {timeLeft > 0 ? (
            <span className="timer-badge">{t('auth.resendIn', { seconds: timeLeft })}</span>
          ) : (
            <button
              type="button"
              className="btn-resend"
              onClick={handleResend}
              disabled={resending}
            >
              {resending ? t('auth.sendingOtp') : t('auth.resendCode')}
            </button>
          )}
        </div>

        <div className="auth-footer">
          {t('auth.wrongEmail')} <Link to="/register">{t('auth.registerAgain')}</Link>
        </div>
      </div>
    </div>
  );
};

export default VerifyOTP;
