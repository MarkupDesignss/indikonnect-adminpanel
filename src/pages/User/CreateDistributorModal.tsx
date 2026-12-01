import React, { useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  FiX,
  FiUser,
  FiCreditCard,
  FiBriefcase,
  FiShield,
  FiCheckCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiEye,
  FiEyeOff,
  FiCheck,
  FiX as FiCross,
} from "react-icons/fi";
import GlobalModal from "@/components/common/GlobalModal";
import userManagementApi, {
  CreateDistributorRequest,
} from "@/api/endpoints/user";


interface CreateDistributorModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type FormErrors = Record<string, string>;

const INITIAL_FORM_DATA: CreateDistributorRequest = {
  full_name: "",
  email: "",
  phone: "",
  password: "",
  password_confirmation: "",
  country: "India",
  date_of_birth: "",
  terms_condition: 1,

  // Keep distributor_id. Do not replace/remove this field.
  distributor_id: "",
  company_name: "",
  gst_in: "",

  sponsor_id: "",
  preferred_placement_ba_id: "",
  placement_tracking_centre: "",
  placement_leg: "left",

  encrypted_aadhaar: "",
  aadhaar_consent: 1,
  encrypted_pan: "",

  bank_holder_name: "",
  bank_name: "",
  title: "Mr.",
  type_of_entity: "Individual",
  branch_name: "",
  encrypted_bank_account: "",
  confirm_account_number: "",
  bank_ifsc: "",
  account_type: "savings",

  location_consent: 1,
  latitude: 0,
  longitude: 0,

  accept_terms: 1,
  accept_agreement: 1,
  accept_code_of_conduct: 1,
  distributor_status: "active",
};

const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getPasswordRules = (password: string) => ({
  minLength: password.length >= 6,
  hasNumber: /[0-9]/.test(password),
  hasUpperCase: /[A-Z]/.test(password),
  hasLowerCase: /[a-z]/.test(password),
  hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password),
});

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
}

const Section: React.FC<SectionProps> = ({
  icon,
  title,
  description,
  children,
}) => (
  <section className="rounded-2xl border border-[#E5EAE5] bg-[#F5F7F5] p-5">
    <div className="mb-4 flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3EA] text-[#163F20]">
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-bold text-[#202721]">{title}</h3>
        {description && (
          <p className="mt-0.5 text-xs text-[#9AA29C]">{description}</p>
        )}
      </div>
    </div>
    {children}
  </section>
);

interface TextFieldProps {
  label: string;
  name: keyof CreateDistributorRequest;
  value: string | number;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  error?: string;
  touched?: boolean;
  placeholder?: string;
  type?: React.HTMLInputTypeAttribute;
  maxLength?: number;
  uppercase?: boolean;
  required?: boolean;
  autoComplete?: string;
  rightElement?: React.ReactNode;
}

const TextField: React.FC<TextFieldProps> = ({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  touched,
  placeholder,
  type = "text",
  maxLength,
  uppercase = false,
  required = false,
  autoComplete = "off",
  rightElement,
}) => {
  const hasError = Boolean(error && touched);

  return (
    <div className="min-w-0">
      <label className="block text-xs font-bold uppercase tracking-wide text-[#9AA29C]">
        {label}{required ? " *" : ""}
      </label>
      <div className="relative mt-1">
        <input
          type={type}
          name={name}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          maxLength={maxLength}
          placeholder={placeholder}
          className={`w-full rounded-xl border ${
            hasError ? "border-[#C23B32]" : "border-[#D8E2D8]"
          } bg-white px-4 py-2.5 ${rightElement ? "pr-12" : ""} text-sm ${
            uppercase ? "uppercase" : ""
          } text-[#202721] outline-none transition focus:border-[#163F20] focus:ring-2 focus:ring-[#163F20]/15`}
        />
        {rightElement}
      </div>
      {hasError && <p className="mt-1 text-xs text-[#C23B32]">{error}</p>}
    </div>
  );
};

interface SelectFieldProps {
  label: string;
  name: keyof CreateDistributorRequest;
  value: string;
  onChange: React.ChangeEventHandler<HTMLSelectElement>;
  options: Array<{ label: string; value: string }>;
}

const SelectField: React.FC<SelectFieldProps> = ({
  label,
  name,
  value,
  onChange,
  options,
}) => (
  <div className="min-w-0">
    <label className="block text-xs font-bold uppercase tracking-wide text-[#9AA29C]">
      {label}
    </label>
    <select
      name={name}
      value={value}
      onChange={onChange}
      className="mt-1 w-full rounded-xl border border-[#D8E2D8] bg-white px-4 py-2.5 text-sm text-[#202721] outline-none transition focus:border-[#163F20] focus:ring-2 focus:ring-[#163F20]/15"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);

interface ConsentFieldProps {
  name: "accept_terms" | "accept_agreement" | "accept_code_of_conduct";
  checked: boolean;
  label: string;
  error?: string;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
}

const ConsentField: React.FC<ConsentFieldProps> = ({
  name,
  checked,
  label,
  error,
  onChange,
}) => (
  <div>
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-xl border ${
        error ? "border-[#C23B32]" : "border-[#163F20]/10"
      } bg-white p-3 hover:bg-[#FAFBFA]`}
    >
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded border-[#163F20]/30 text-[#163F20] focus:ring-[#163F20]/20"
      />
      <span className="text-sm font-medium text-[#202721]">{label} *</span>
    </label>
    {error && <p className="mt-1 text-xs text-[#C23B32]">{error}</p>}
  </div>
);

const CreateDistributorModal: React.FC<CreateDistributorModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState<CreateDistributorRequest>({
    ...INITIAL_FORM_DATA,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const passwordRules = useMemo(
    () => getPasswordRules(formData.password),
    [formData.password]
  );

  const allRulesPassed = Object.values(passwordRules).every(Boolean);
  const passwordMatch =
    formData.password === formData.password_confirmation &&
    formData.password_confirmation.length > 0;

  const resetForm = () => {
    setFormData({ ...INITIAL_FORM_DATA });
    setErrors({});
    setGeneralError(null);
    setTouched({});
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const clearFieldError = (fieldName: string) => {
    setErrors((previous) => {
      if (!previous[fieldName]) return previous;
      const next = { ...previous };
      delete next[fieldName];
      return next;
    });
  };

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    const isCheckbox =
      event.target instanceof HTMLInputElement &&
      event.target.type === "checkbox";
    const nextValue = isCheckbox
      ? (event.target as HTMLInputElement).checked
        ? 1
        : 0
      : value;

    setFormData((previous) => ({
      ...previous,
      [name]: nextValue,
    }));

    setTouched((previous) => ({ ...previous, [name]: true }));
    clearFieldError(name);
    setGeneralError(null);

    if (name === "password" || name === "password_confirmation") {
      const nextPassword =
        name === "password" ? value : formData.password;
      const nextConfirmation =
        name === "password_confirmation"
          ? value
          : formData.password_confirmation;

      if (
        nextPassword &&
        nextConfirmation &&
        nextPassword !== nextConfirmation
      ) {
        setErrors((previous) => ({
          ...previous,
          password_confirmation: "Passwords do not match",
        }));
      }
    }
  };

  const validateField = (fieldName: string) => {
    const nextErrors: FormErrors = {};

    switch (fieldName) {
      case "full_name":
        if (!formData.full_name.trim()) {
          nextErrors.full_name = "Full name is required";
        }
        break;
      case "email":
        if (!formData.email.trim()) {
          nextErrors.email = "Email is required";
        } else if (!EMAIL_REGEX.test(formData.email)) {
          nextErrors.email = "Invalid email format";
        }
        break;
      case "phone":
        if (!formData.phone.trim()) {
          nextErrors.phone = "Phone number is required";
        }
        break;
      case "date_of_birth":
        if (!formData.date_of_birth) {
          nextErrors.date_of_birth = "Date of birth is required";
        }
        break;
      case "password":
        if (formData.password.length < 6) {
          nextErrors.password = "Password must be at least 6 characters";
        }
        break;
      case "password_confirmation":
        if (formData.password !== formData.password_confirmation) {
          nextErrors.password_confirmation = "Passwords do not match";
        }
        break;
      case "distributor_id":
        if (!formData.distributor_id.trim()) {
          nextErrors.distributor_id = "Distributor ID (BA ID) is required";
        }
        break;
      case "company_name":
        if (!formData.company_name.trim()) {
          nextErrors.company_name = "Company name is required";
        }
        break;
      case "gst_in":
        if (!formData.gst_in.trim()) {
          nextErrors.gst_in = "GST number is required";
        } else if (!GST_REGEX.test(formData.gst_in.trim().toUpperCase())) {
          nextErrors.gst_in = "Invalid GST format (e.g., 22AAAAA0000A1Z5)";
        }
        break;
      case "sponsor_id":
        if (!formData.sponsor_id.trim()) {
          nextErrors.sponsor_id = "Sponsor ID is required";
        }
        break;
      case "preferred_placement_ba_id":
        if (!formData.preferred_placement_ba_id.trim()) {
          nextErrors.preferred_placement_ba_id =
            "Preferred placement BA ID is required";
        }
        break;
      case "placement_tracking_centre":
        if (!formData.placement_tracking_centre.trim()) {
          nextErrors.placement_tracking_centre =
            "Placement tracking centre is required";
        }
        break;
      case "encrypted_aadhaar":
        if (!/^\d{12}$/.test(formData.encrypted_aadhaar.trim())) {
          nextErrors.encrypted_aadhaar =
            "Valid Aadhaar number is required (12 digits)";
        }
        break;
      case "encrypted_pan":
        if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(formData.encrypted_pan.trim().toUpperCase())) {
          nextErrors.encrypted_pan =
            "Valid PAN is required (e.g., ABCDE1234F)";
        }
        break;
      case "bank_holder_name":
        if (!formData.bank_holder_name.trim()) {
          nextErrors.bank_holder_name = "Bank holder name is required";
        }
        break;
      case "bank_name":
        if (!formData.bank_name.trim()) {
          nextErrors.bank_name = "Bank name is required";
        }
        break;
      case "encrypted_bank_account":
        if (!formData.encrypted_bank_account.trim()) {
          nextErrors.encrypted_bank_account =
            "Bank account number is required";
        }
        break;
      case "confirm_account_number":
        if (
          !formData.confirm_account_number ||
          formData.encrypted_bank_account !== formData.confirm_account_number
        ) {
          nextErrors.confirm_account_number = "Account numbers do not match";
        }
        break;
      case "bank_ifsc":
        if (!formData.bank_ifsc.trim()) {
          nextErrors.bank_ifsc = "IFSC code is required";
        }
        break;
    }

    setErrors((previous) => {
      const next = { ...previous };
      delete next[fieldName];
      return { ...next, ...nextErrors };
    });
  };

  const handleBlur = (
    event: React.FocusEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name } = event.target;
    setTouched((previous) => ({ ...previous, [name]: true }));
    validateField(name);
  };

  const validate = (): {
    isValid: boolean;
    firstErrorField: string | null;
  } => {
    const nextErrors: FormErrors = {};

    const requiredTextFields: Array<{
      key: keyof CreateDistributorRequest;
      label: string;
    }> = [
      { key: "full_name", label: "Full name" },
      { key: "phone", label: "Phone number" },
      { key: "date_of_birth", label: "Date of birth" },
      { key: "distributor_id", label: "Distributor ID (BA ID)" },
      { key: "company_name", label: "Company name" },
      { key: "sponsor_id", label: "Sponsor ID" },
      { key: "preferred_placement_ba_id", label: "Preferred placement BA ID" },
      { key: "placement_tracking_centre", label: "Placement tracking centre" },
      { key: "bank_holder_name", label: "Bank holder name" },
      { key: "bank_name", label: "Bank name" },
      { key: "encrypted_bank_account", label: "Bank account number" },
      { key: "bank_ifsc", label: "IFSC code" },
    ];

    requiredTextFields.forEach(({ key, label }) => {
      const value = formData[key];
      if (typeof value !== "string" || !value.trim()) {
        nextErrors[String(key)] = `${label} is required`;
      }
    });

    if (!formData.email.trim()) {
      nextErrors.email = "Email is required";
    } else if (!EMAIL_REGEX.test(formData.email)) {
      nextErrors.email = "Invalid email format";
    }

    if (formData.password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters";
    }

    if (formData.password !== formData.password_confirmation) {
      nextErrors.password_confirmation = "Passwords do not match";
    }

    if (!formData.gst_in.trim()) {
      nextErrors.gst_in = "GST number is required";
    } else if (!GST_REGEX.test(formData.gst_in.trim().toUpperCase())) {
      nextErrors.gst_in = "Invalid GST format (e.g., 22AAAAA0000A1Z5)";
    }

    if (!/^\d{12}$/.test(formData.encrypted_aadhaar.trim())) {
      nextErrors.encrypted_aadhaar =
        "Valid Aadhaar number is required (12 digits)";
    }

    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(formData.encrypted_pan.trim().toUpperCase())) {
      nextErrors.encrypted_pan = "Valid PAN is required (e.g., ABCDE1234F)";
    }

    if (formData.encrypted_bank_account !== formData.confirm_account_number) {
      nextErrors.confirm_account_number = "Account numbers do not match";
    }

    if (formData.accept_terms !== 1) {
      nextErrors.accept_terms = "You must accept the terms";
    }
    if (formData.accept_agreement !== 1) {
      nextErrors.accept_agreement = "You must accept the agreement";
    }
    if (formData.accept_code_of_conduct !== 1) {
      nextErrors.accept_code_of_conduct =
        "You must accept the code of conduct";
    }

    const firstErrorField = Object.keys(nextErrors)[0] || null;
    setErrors(nextErrors);
    return {
      isValid: Object.keys(nextErrors).length === 0,
      firstErrorField,
    };
  };

  const scrollToError = (fieldName: string) => {
    const element = document.querySelector<HTMLElement>(
      `[name="${CSS.escape(fieldName)}"]`
    );
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.focus();
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGeneralError(null);

    const allFields = Object.keys(formData);
    const touchedState: Record<string, boolean> = {};
    allFields.forEach((field) => {
      touchedState[field] = true;
    });
    setTouched(touchedState);

    const { isValid, firstErrorField } = validate();

    if (!isValid) {
      toast.error("Please fix all validation errors");
      if (firstErrorField) {
        window.setTimeout(() => scrollToError(firstErrorField), 100);
      }
      return;
    }

    try {
      setLoading(true);

      const payload: CreateDistributorRequest = {
        full_name: formData.full_name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
        password_confirmation: formData.password_confirmation,
        country: formData.country || "India",
        date_of_birth: formData.date_of_birth,
        terms_condition: formData.terms_condition || 1,

        // Keep this field in the API payload.
        distributor_id: formData.distributor_id.trim(),
        company_name: formData.company_name.trim(),
        gst_in: formData.gst_in.trim().toUpperCase(),

        sponsor_id: formData.sponsor_id.trim(),
        preferred_placement_ba_id:
          formData.preferred_placement_ba_id.trim(),
        placement_tracking_centre:
          formData.placement_tracking_centre.trim(),
        placement_leg: formData.placement_leg || "left",

        encrypted_aadhaar: formData.encrypted_aadhaar.trim(),
        aadhaar_consent: formData.aadhaar_consent || 1,
        encrypted_pan: formData.encrypted_pan.trim().toUpperCase(),

        bank_holder_name: formData.bank_holder_name.trim(),
        bank_name: formData.bank_name.trim(),
        title: formData.title || "Mr.",
        type_of_entity: formData.type_of_entity || "Individual",
        branch_name: formData.branch_name.trim(),
        encrypted_bank_account: formData.encrypted_bank_account.trim(),
        confirm_account_number: formData.confirm_account_number.trim(),
        bank_ifsc: formData.bank_ifsc.trim().toUpperCase(),
        account_type: formData.account_type || "savings",

        location_consent: formData.location_consent || 1,
        latitude: Number(formData.latitude) || 0,
        longitude: Number(formData.longitude) || 0,

        accept_terms: formData.accept_terms,
        accept_agreement: formData.accept_agreement,
        accept_code_of_conduct: formData.accept_code_of_conduct,
        distributor_status: formData.distributor_status || "active",
      };

      const response = await userManagementApi.createDistributor(payload);

      if (response.status === 200 || response.status === 201) {
        const isSuccess = response.data?.success ?? true;

        if (isSuccess) {
          toast.success(
            response.data?.message || "Distributor created successfully!"
          );
          resetForm();
          onClose();
          onSuccess?.();
          return;
        }
      }

      const message =
        response.data?.message || "Failed to create distributor";
      setGeneralError(message);
      toast.error(message);
    } catch (error: any) {
      console.error("Create distributor error:", error);

      const backendErrors = error?.response?.data?.errors;
      if (backendErrors && typeof backendErrors === "object") {
        const formattedErrors: FormErrors = {};
        Object.entries(backendErrors).forEach(([key, value]) => {
          formattedErrors[key] = Array.isArray(value)
            ? String(value[0] || "Invalid value")
            : String(value || "Invalid value");
        });

        setErrors(formattedErrors);
        toast.error("Please fix the validation errors");
        const firstErrorField = Object.keys(formattedErrors)[0];
        if (firstErrorField) {
          window.setTimeout(() => scrollToError(firstErrorField), 100);
        }
      } else {
        const message =
          error?.response?.data?.message ||
          error?.message ||
          "Failed to create distributor. Please try again.";
        setGeneralError(message);
        toast.error(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      resetForm();
      onClose();
    }
  };

  if (!open) return null;

  return (
    <GlobalModal
      isOpen={open}
      onClose={handleClose}
      closeOnOverlayClick={!loading}
    >
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#E5EAE5] bg-white shadow-2xl">
        <div className="h-1 w-full bg-gradient-to-r from-[#4C8A57] via-[#163F20] to-[#0F3219]" />

        {/* HEADER */}
        <div className="flex items-start justify-between gap-4 border-b border-[#163F20]/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#4C8A57] to-[#163F20] text-sm font-bold text-white">
              <FiBriefcase size={19} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#163F20]">
                Distributor Management
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-[#202721]">
                Create Distributor
              </h2>
              <p className="mt-1 text-xs text-[#9AA29C]">
                Register a new distributor with KYC and banking details
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#163F20]/15 bg-[#F5F7F5] text-[#163F20] transition hover:bg-[#EAF3EA] disabled:opacity-50"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* BODY */}
        <form
          onSubmit={handleSubmit}
          autoComplete="off"
          className="max-h-[calc(95vh-150px)] overflow-y-auto p-5 sm:p-6"
        >
          {/* Hidden inputs help prevent browser autofill. */}
          <input
            type="text"
            name="fakeusernameremembered"
            autoComplete="username"
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
          />
          <input
            type="password"
            name="fakepasswordremembered"
            autoComplete="new-password"
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
          />

          {generalError && (
            <div className="mb-4 rounded-xl border border-[#C23B32]/25 bg-[#FBEAEA] p-4">
              <div className="flex items-start gap-3">
                <FiAlertCircle className="mt-0.5 text-[#C23B32]" size={18} />
                <div>
                  <p className="text-sm font-bold text-[#C23B32]">Error</p>
                  <p className="text-sm text-[#C23B32]/80">{generalError}</p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-6">
            {/* PERSONAL INFORMATION */}
            <Section icon={<FiUser size={17} />} title="Personal Information">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField
                  label="Full Name"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.full_name}
                  touched={touched.full_name}
                  placeholder="Enter full name"
                  required
                />
                <TextField
                  label="Email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.email}
                  touched={touched.email}
                  placeholder="Enter email address"
                  required
                />
                <TextField
                  label="Phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.phone}
                  touched={touched.phone}
                  placeholder="Enter phone number"
                  required
                />
                <TextField
                  label="Date of Birth"
                  name="date_of_birth"
                  type="date"
                  value={formData.date_of_birth}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.date_of_birth}
                  touched={touched.date_of_birth}
                  required
                />
                <TextField
                  label="Country"
                  name="country"
                  value={formData.country}
                  onChange={handleChange}
                  placeholder="Enter country"
                />
                <SelectField
                  label="Title"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  options={[
                    { label: "Mr.", value: "Mr." },
                    { label: "Ms.", value: "Ms." },
                    { label: "Mrs.", value: "Mrs." },
                    { label: "Dr.", value: "Dr." },
                  ]}
                />
              </div>
            </Section>

            {/* SECURITY */}
            <Section icon={<FiShield size={17} />} title="Security">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField
                  label="Password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.password}
                  touched={touched.password}
                  placeholder="Min 6 characters"
                  required
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9AA29C] hover:text-[#163F20]"
                    >
                      {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                    </button>
                  }
                />
                <TextField
                  label="Confirm Password"
                  name="password_confirmation"
                  type={showConfirmPassword ? "text" : "password"}
                  value={formData.password_confirmation}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.password_confirmation}
                  touched={touched.password_confirmation}
                  placeholder="Confirm password"
                  required
                  rightElement={
                    <>
                      {touched.password_confirmation && passwordMatch && (
                        <FiCheck
                          className="absolute right-12 top-1/2 -translate-y-1/2 text-[#1F7A3D]"
                          size={18}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword((value) => !value)
                        }
                        aria-label={
                          showConfirmPassword
                            ? "Hide confirm password"
                            : "Show confirm password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9AA29C] hover:text-[#163F20]"
                      >
                        {showConfirmPassword ? (
                          <FiEyeOff size={18} />
                        ) : (
                          <FiEye size={18} />
                        )}
                      </button>
                    </>
                  }
                />
              </div>

              {formData.password && (
                <div className="mt-4 rounded-xl border border-[#163F20]/10 bg-white p-4">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#9AA29C]">
                    Password Requirements:
                  </p>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {(
                      [
                        [passwordRules.minLength, "At least 6 characters"],
                        [passwordRules.hasNumber, "Contains a number"],
                        [passwordRules.hasUpperCase, "Contains uppercase letter"],
                        [passwordRules.hasLowerCase, "Contains lowercase letter"],
                        [passwordRules.hasSpecialChar, "Contains special character"],
                      ] as Array<[boolean, string]>
                    ).map(([passed, label]) => (
                      <div
                        key={label}
                        className={`flex items-center gap-2 text-xs ${
                          passed ? "text-[#1F7A3D]" : "text-[#9AA29C]"
                        }`}
                      >
                        {passed ? <FiCheck size={14} /> : <FiCross size={14} />}
                        {label}
                      </div>
                    ))}
                  </div>
                  {allRulesPassed && (
                    <p className="mt-2 text-xs font-bold text-[#1F7A3D]">
                      ✓ Strong password
                    </p>
                  )}
                </div>
              )}
            </Section>

            {/* DISTRIBUTOR IDENTITY */}
            <Section
              icon={<FiBriefcase size={17} />}
              title="Distributor Identity"
              description="Distributor ID, company name and GST details"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <TextField
                  label="Distributor ID (BA ID)"
                  name="distributor_id"
                  value={formData.distributor_id}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.distributor_id}
                  touched={touched.distributor_id}
                  placeholder="e.g., IND-0077"
                  required
                />
                <TextField
                  label="Company Name"
                  name="company_name"
                  value={formData.company_name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.company_name}
                  touched={touched.company_name}
                  placeholder="Enter company name"
                  required
                />
                <TextField
                  label="GST Number"
                  name="gst_in"
                  value={formData.gst_in}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.gst_in}
                  touched={touched.gst_in}
                  maxLength={15}
                  uppercase
                  placeholder="e.g., 22AAAAA0000A1Z5"
                  required
                />
              </div>
            </Section>

            {/* SPONSOR & PLACEMENT */}
            <Section
              icon={<FiBriefcase size={17} />}
              title="Sponsor & Placement"
              description="Sponsor and placement mapping for the distributor"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField
                  label="Sponsor ID"
                  name="sponsor_id"
                  value={formData.sponsor_id}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.sponsor_id}
                  touched={touched.sponsor_id}
                  placeholder="Enter sponsor ID"
                  required
                />
                <TextField
                  label="Preferred Placement BA ID"
                  name="preferred_placement_ba_id"
                  value={formData.preferred_placement_ba_id}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.preferred_placement_ba_id}
                  touched={touched.preferred_placement_ba_id}
                  placeholder="Enter preferred placement BA ID"
                  required
                />
                <TextField
                  label="Placement Tracking Centre"
                  name="placement_tracking_centre"
                  value={formData.placement_tracking_centre}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.placement_tracking_centre}
                  touched={touched.placement_tracking_centre}
                  placeholder="e.g., 001"
                  required
                />
                <SelectField
                  label="Placement Leg"
                  name="placement_leg"
                  value={formData.placement_leg}
                  onChange={handleChange}
                  options={[
                    { label: "Left", value: "left" },
                    { label: "Right", value: "right" },
                  ]}
                />
                <SelectField
                  label="Type of Entity"
                  name="type_of_entity"
                  value={formData.type_of_entity}
                  onChange={handleChange}
                  options={[
                    { label: "Individual", value: "Individual" },
                    { label: "Proprietorship", value: "Proprietorship" },
                    { label: "Partnership", value: "Partnership" },
                    { label: "LLP", value: "LLP" },
                    { label: "Private Limited", value: "Private Limited" },
                  ]}
                />
              </div>
            </Section>

            {/* KYC DOCUMENTS */}
            <Section icon={<FiCreditCard size={17} />} title="KYC Documents">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField
                  label="Aadhaar Number (12 digits)"
                  name="encrypted_aadhaar"
                  value={formData.encrypted_aadhaar}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.encrypted_aadhaar}
                  touched={touched.encrypted_aadhaar}
                  maxLength={12}
                  placeholder="Enter 12-digit Aadhaar"
                  required
                />
                <TextField
                  label="PAN Number (10 characters)"
                  name="encrypted_pan"
                  value={formData.encrypted_pan}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.encrypted_pan}
                  touched={touched.encrypted_pan}
                  maxLength={10}
                  uppercase
                  placeholder="Enter PAN (e.g., ABCDE1234F)"
                  required
                />
              </div>
            </Section>

            {/* BANKING DETAILS */}
            <Section icon={<FiCreditCard size={17} />} title="Banking Details">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField
                  label="Bank Holder Name"
                  name="bank_holder_name"
                  value={formData.bank_holder_name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.bank_holder_name}
                  touched={touched.bank_holder_name}
                  placeholder="Enter bank holder name"
                  required
                />
                <TextField
                  label="Bank Name"
                  name="bank_name"
                  value={formData.bank_name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.bank_name}
                  touched={touched.bank_name}
                  placeholder="Enter bank name"
                  required
                />
                <TextField
                  label="Branch Name"
                  name="branch_name"
                  value={formData.branch_name}
                  onChange={handleChange}
                  placeholder="Enter branch name"
                />
                <SelectField
                  label="Account Type"
                  name="account_type"
                  value={formData.account_type}
                  onChange={handleChange}
                  options={[
                    { label: "Savings", value: "savings" },
                    { label: "Current", value: "current" },
                    { label: "Salary", value: "salary" },
                  ]}
                />
                <TextField
                  label="Account Number"
                  name="encrypted_bank_account"
                  value={formData.encrypted_bank_account}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.encrypted_bank_account}
                  touched={touched.encrypted_bank_account}
                  maxLength={20}
                  placeholder="Enter bank account number"
                  required
                />
                <TextField
                  label="Confirm Account Number"
                  name="confirm_account_number"
                  value={formData.confirm_account_number}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.confirm_account_number}
                  touched={touched.confirm_account_number}
                  maxLength={20}
                  placeholder="Confirm account number"
                  required
                  rightElement={
                    touched.confirm_account_number &&
                    formData.confirm_account_number &&
                    formData.encrypted_bank_account ===
                      formData.confirm_account_number ? (
                      <FiCheck
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1F7A3D]"
                        size={18}
                      />
                    ) : undefined
                  }
                />
                <TextField
                  label="IFSC Code"
                  name="bank_ifsc"
                  value={formData.bank_ifsc}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  error={errors.bank_ifsc}
                  touched={touched.bank_ifsc}
                  maxLength={11}
                  uppercase
                  placeholder="Enter IFSC code"
                  required
                />
              </div>
            </Section>

            {/* CONSENTS */}
            <Section
              icon={<FiCheckCircle size={17} />}
              title="Consents & Agreements"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <ConsentField
                  name="accept_terms"
                  checked={formData.accept_terms === 1}
                  label="Accept Terms"
                  error={errors.accept_terms}
                  onChange={handleChange}
                />
                <ConsentField
                  name="accept_agreement"
                  checked={formData.accept_agreement === 1}
                  label="Accept Agreement"
                  error={errors.accept_agreement}
                  onChange={handleChange}
                />
                <ConsentField
                  name="accept_code_of_conduct"
                  checked={formData.accept_code_of_conduct === 1}
                  label="Code of Conduct"
                  error={errors.accept_code_of_conduct}
                  onChange={handleChange}
                />
              </div>
            </Section>
          </div>

          {/* FOOTER */}
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="rounded-xl border border-[#163F20]/20 bg-white px-6 py-2.5 text-sm font-semibold text-[#59645C] transition hover:bg-[#F5F7F5] hover:text-[#163F20] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4C8A57] to-[#163F20] px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-[#163F20]/20 transition hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-70"
            >
              {loading ? (
                <>
                  <FiRefreshCw size={16} className="animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <FiBriefcase size={16} />
                  Create Distributor
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </GlobalModal>
  );
};

export default CreateDistributorModal;
