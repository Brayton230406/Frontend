import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import FormField from '../../src/components/FormField.vue';
import DataState from '../../src/components/DataState.vue';
import SearchSelect from '../../src/components/SearchSelect.vue';
import { useForm } from '../../src/composables/useForm.js';

describe('FormField', () => {
  it('asocia ayuda y error al control', () => {
    const w = mount(FormField, { props: { id: 'sku', label: 'SKU', hint: 'Único', error: 'Repetido' }, slots: { default: '<template #default="{ attrs }"><input v-bind="attrs"></template>' } });
    const input = w.get('input');
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(input.attributes('aria-describedby')).toBe('sku-hint sku-error');
    expect(w.get('#sku-error').text()).toBe('Repetido');
  });
});

describe('DataState', () => {
  it('muestra error con reintento', async () => {
    const w = mount(DataState, { props: { error: new Error('Sin conexión') } });
    expect(w.text()).toContain('Sin conexión');
    await w.get('button').trigger('click');
    expect(w.emitted('retry')).toHaveLength(1);
  });
  it('muestra vacío', () => expect(mount(DataState, { props: { empty: true, emptyTitle: 'Nada' } }).text()).toContain('Nada'));
});

describe('SearchSelect', () => {
  it('filtra sin tildes y elige con teclado', async () => {
    const w = mount(SearchSelect, { props: { id: 'p', modelValue: null, options: [{ value: '1', label: 'Maracuyá', activo: true }, { value: '2', label: 'Coco', activo: true }] } });
    const input = w.get('input');
    await input.trigger('focus');
    await input.setValue('maracuya');
    expect(w.findAll('[role=option]')).toHaveLength(1);
    await input.trigger('keydown', { key: 'Enter' });
    expect(w.emitted('update:modelValue')[0]).toEqual(['1']);
  });
});

describe('useForm', () => {
  it('evita el doble envío y conserva los valores si el servidor falla', async () => {
    const form = useForm({ nombre: 'Ron' });
    const action = vi.fn(() => new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('Revisa'), { fields: { nombre: 'Duplicado' } })), 10)));
    const first = form.submit(action);
    form.submit(action);
    await first; await flushPromises();
    expect(action).toHaveBeenCalledTimes(1);
    expect(form.values.nombre).toBe('Ron');
    expect(form.errors.nombre).toBe('Duplicado');
  });
});
