// Formularios: errores junto al campo, conserva lo escrito si falla, evita doble envío y enfoca el primer error.
import { reactive, ref, nextTick } from 'vue';

export function useForm(initial, { validate } = {}) {
  const values = reactive(structuredClone(initial));
  const errors = reactive({});
  const submitting = ref(false);
  const formError = ref('');
  const success = ref('');
  function clearErrors() { for (const k of Object.keys(errors)) delete errors[k]; formError.value = ''; }
  function setErrors(fields) { clearErrors(); Object.assign(errors, fields || {}); }
  async function focusFirstError(root) {
    await nextTick();
    const el = (root || document).querySelector('[aria-invalid="true"]');
    el?.focus?.();
  }
  async function submit(action, { root, onSuccess } = {}) {
    if (submitting.value) return undefined; // un segundo clic no envía de nuevo
    success.value = ''; clearErrors();
    const local = validate ? validate(values) : {};
    if (Object.keys(local).length) {
      setErrors(local); formError.value = 'Revisa los campos marcados.';
      focusFirstError(root); return undefined;
    }
    submitting.value = true;
    try {
      const result = await action(values);
      onSuccess?.(result);
      return result;
    } catch (error) {
      if (error?.fields) setErrors(error.fields);
      formError.value = error?.message || 'No se pudo guardar.';
      if (error?.fields) focusFirstError(root);
      return undefined; // los valores escritos se mantienen
    } finally {
      submitting.value = false;
    }
  }
  function reset(next = initial) {
    for (const key of Object.keys(values)) delete values[key];
    Object.assign(values, structuredClone(next)); clearErrors(); success.value = '';
  }
  return { values, errors, submitting, formError, success, submit, setErrors, clearErrors, reset };
}
