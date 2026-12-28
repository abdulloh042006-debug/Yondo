import { useState } from 'react';
import type { components } from '../api/schema';
import { ADULT_AGE } from './age';

type Account = components['schemas']['UserResponse'];

/** Discard unsaved values on cancel. Start each edit from the current account. */
export function useProfileDraft(user: Account) {
  const [editing, setEditing] = useState(false);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [city, setCity] = useState('');
  const start = () => {
    setAge(user.age?.toString() ?? '');
    setGender(user.gender ?? '');
    setCity(user.city ?? '');
    setEditing(true);
  };
  const close = () => {
    setEditing(false);
    setAge('');
    setGender('');
    setCity('');
  };
  const years = age.trim() === '' ? null : Number(age);
  const ageInvalid = !user.date_of_birth && years !== null &&
    (!Number.isInteger(years) || years < ADULT_AGE || years > 120);
  const payload: components['schemas']['UserProfileUpdate'] = {
    ...(user.date_of_birth ? {} : { age: years }),
    gender: gender.trim() || null,
    city: city.trim() || null,
  };
  return { editing, start, close, age, setAge, gender, setGender, city, setCity, ageInvalid, payload };
}
