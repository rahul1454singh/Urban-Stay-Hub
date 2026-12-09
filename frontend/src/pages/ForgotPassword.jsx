import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { forgotPassword, resetPassword } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const ForgotPassword = () => {
  const { t } = useLanguage();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  const navigate = useNavigate();

  useEffect(() => {
    if (timeLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const handleRequestOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await forgotPassword({ email });
      if (res.data.success) {
        if (res.data.emailSent === false) {
          toast(res.data.message, { icon: '⚠️' });
        } else {
          toast.success(res.data.message);
        }
        setStep(2);
        setTimeLeft(60);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('auth.otpSendError'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      return toast.error(t('auth.passwordsMismatch'));
    }

    setLoading(true);
    try {
      const res = await resetPassword({ email, otp, newPassword });
      if (res.data.success) {
        toast.success(res.data.message);
        navigate('/login');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('auth.resetError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h2>{step === 1 ? t('auth.forgotTitle') : t('auth.resetTitle')}</h2>
          <p>
            {step === 1
              ? t('auth.forgotSubtitle')
              : t('auth.resetSubtitle', { email })}
          </p>
        </div>

        {step === 1 ? (
          <form onSubmit={handleRequestOTP} className="auth-form">
            <div className="form-group">
              <label htmlFor="resetEmail">{t('auth.registeredEmail')}</label>
              <input
                id="resetEmail"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? t('auth.sendingOtp') : t('auth.sendResetOtp')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit} className="auth-form">
            <div className="form-group">
              <label htmlFor="resetOtp">{t('auth.sixDigitOtp')}</label>
              <input
                id="resetOtp"
                type="text"
                inputMode="numeric"
                className="form-input otp-input"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                maxLength="6"
                pattern="\d{6}"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="newPassword">{t('auth.newPassword')}</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  style={{ paddingRight: '60px' }}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength="6"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="password-toggle-text-btn"
                >
                  {showPassword ? t('auth.hide') : t('auth.show')}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="confirmNewPassword">{t('auth.confirmNewPassword')}</label>
              <input
                id="confirmNewPassword"
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength="6"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? t('auth.updatingPassword') : t('auth.resetPasswordBtn')}
            </button>

            <div className="resend-section">
              {timeLeft > 0 ? (
                <span className="timer-badge">{t('auth.resendIn', { seconds: timeLeft })}</span>
              ) : (
                <button type="button" className="btn-resend" onClick={handleRequestOTP} disabled={loading}>
                  {t('auth.resendResetOtp')}
                </button>
              )}
            </div>
          </form>
        )}

        <div className="auth-footer">
          {t('auth.rememberedPassword')} <Link to="/login">{t('auth.backToLogin')}</Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
