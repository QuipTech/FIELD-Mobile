/** A tablet's 9-digit FIELD ID, shown in threes so it can be read across. */
export const normaliseFieldId = (value: string) => value.replace(/\D/g, '').slice(0, 9);

export const isFieldId = (value: string) => normaliseFieldId(value).length === 9;

export const formatFieldId = (value: string) =>
  normaliseFieldId(value).replace(/(\d{3})(?=\d)/g, '$1 ');
