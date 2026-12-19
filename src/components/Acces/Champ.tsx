import a from "./acces.module.css";

type Props = {
  name: string;
  libelle: string;
  type?: "text" | "email" | "tel";
  autoComplete: string;
  maxLength: number;
  requis?: boolean;
  placeholder?: string;
  aide?: string;
  inputMode?: "numeric" | "url";
  pattern?: string;
  /** Préfixe des identifiants, pour éviter les doublons dans la page. */
  prefixe?: string;
};

/** Champ de saisie des cartes de connexion et d'inscription. */
export default function Champ({
  name,
  libelle,
  type = "text",
  autoComplete,
  maxLength,
  requis = true,
  placeholder,
  aide,
  inputMode,
  pattern,
  prefixe = "acces",
}: Props) {
  const id = `${prefixe}-${name}`;
  return (
    <div className={a.champ}>
      <label htmlFor={id} className={a.libelle}>
        {libelle}
        {!requis && <span className={a.facultatif}> · facultatif</span>}
      </label>
      {aide && (
        <span id={`${id}-aide`} className={a.aide}>
          {aide}
        </span>
      )}
      <input
        id={id}
        name={name}
        type={type}
        required={requis}
        maxLength={maxLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        inputMode={inputMode}
        pattern={pattern}
        aria-describedby={aide ? `${id}-aide` : undefined}
        className={a.saisie}
      />
    </div>
  );
}
