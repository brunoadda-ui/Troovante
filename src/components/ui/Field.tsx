/*
 * Briques de formulaire inspirées du composant « field-04 » de shadcn/ui
 * (FieldSet, FieldLegend, FieldGroup, Field, FieldLabel, Input, Select, Checkbox),
 * réécrites en CSS Modules pour suivre le reste du site, qui n'utilise pas Tailwind.
 * Les déroulants et cases à cocher restent ceux du navigateur, mis en forme :
 * ils gardent ainsi la validation « obligatoire » et l'envoi du formulaire.
 */
import type {
  ComponentPropsWithoutRef,
  HTMLAttributes,
  InputHTMLAttributes,
  LabelHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import s from "./field.module.css";

const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

export function FieldSet({ className, ...props }: ComponentPropsWithoutRef<"fieldset">) {
  return <fieldset className={cx(s.fieldSet, className)} {...props} />;
}

export function FieldLegend({ className, ...props }: ComponentPropsWithoutRef<"legend">) {
  return <legend className={cx(s.legend, className)} {...props} />;
}

export function FieldDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cx(s.description, className)} {...props} />;
}

export function FieldGroup({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx(s.group, className)} {...props} />;
}

/** Plusieurs champs côte à côte (2 par défaut), empilés sur téléphone. */
export function FieldRow({ cols = 2, className, ...props }: HTMLAttributes<HTMLDivElement> & { cols?: 2 | 4 }) {
  return <div className={cx(s.row, cols === 4 && s.row4, className)} {...props} />;
}

export function Field({
  orientation = "vertical",
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { orientation?: "vertical" | "horizontal" }) {
  return <div className={cx(s.field, orientation === "horizontal" && s.horizontal, className)} {...props} />;
}

export function FieldLabel({
  optionnel = false,
  className,
  children,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement> & { optionnel?: boolean }) {
  return (
    <label className={cx(s.label, className)} {...props}>
      {children}
      {optionnel && <span className={s.optional}> (facultatif)</span>}
    </label>
  );
}

export function FieldSeparator({ className }: { className?: string }) {
  return <hr className={cx(s.separator, className)} />;
}

/**
 * Rubrique d'un long formulaire : son titre et une phrase d'explication,
 * puis les champs en dessous, sur toute la largeur.
 */
export function FormSection({
  id,
  numero,
  titre,
  description,
  children,
  className,
}: {
  id?: string;
  numero?: number;
  titre: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cx(s.section, className)}>
      <div className={s.sectionHead}>
        {numero !== undefined && (
          <span className={s.step} aria-hidden="true">
            {String(numero).padStart(2, "0")}
          </span>
        )}
        <h2 className={s.sectionTitle}>{titre}</h2>
        {description && <p className={s.sectionDescription}>{description}</p>}
      </div>
      <div className={s.sectionBody}>{children}</div>
    </section>
  );
}

/** Champ de saisie ; `suffixe` affiche une unité (cm, kg, €) à droite, dans le cadre. */
export function Input({
  className,
  type = "text",
  suffixe,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { suffixe?: string }) {
  const champ = (
    <input type={type} className={cx(s.control, s.input, suffixe && s.inputAffixed, className)} {...props} />
  );
  if (!suffixe) return champ;
  return (
    <div className={s.affix}>
      {champ}
      <span className={s.affixText} aria-hidden="true">
        {suffixe}
      </span>
    </div>
  );
}

/** Case à cocher présentée comme une carte : un titre, une précision, cadre noirci une fois cochée. */
export function ChoiceCard({
  titre,
  description,
  badge,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  titre: ReactNode;
  description?: ReactNode;
  badge?: string;
}) {
  return (
    <label className={s.choice}>
      <Checkbox {...props} />
      <span className={s.choiceText}>
        <span className={s.choiceTitle}>
          {titre}
          {badge && <span className={s.badge}>{badge}</span>}
        </span>
        {description && <span className={s.choiceDescription}>{description}</span>}
      </span>
    </label>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(s.control, s.textarea, className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={s.selectWrap}>
      <select className={cx(s.control, s.select, className)} {...props}>
        {children}
      </select>
      <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" className={s.selectIcon} />
    </div>
  );
}

export function Checkbox({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <span className={cx(s.checkWrap, className)}>
      <input type="checkbox" className={s.checkbox} {...props} />
      <Check size={12} strokeWidth={2.5} aria-hidden="true" className={s.checkIcon} />
    </span>
  );
}
