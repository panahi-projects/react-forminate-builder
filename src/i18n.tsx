"use client"

import { createContext, useContext, useMemo, type ReactNode } from 'react'

export type Locale = 'en' | 'fa'
export type Messages = Readonly<Record<string, string>>
export type Translate = (key: string, values?: Record<string, string | number>) => string

const fa: Messages = {
  'Untitled form': 'فرم بدون عنوان',
  'Submit': 'ارسال',
  'Basic fields': 'فیلدهای پایه',
  'Short text': 'متن کوتاه',
  'Long text': 'متن بلند',
  'Email': 'ایمیل',
  'Number': 'عدد',
  'Phone': 'تلفن',
  'Date': 'تاریخ',
  'Password': 'رمز عبور',
  'Website': 'وب‌سایت',
  'Choice fields': 'فیلدهای انتخابی',
  'Dropdown': 'فهرست کشویی',
  'Radio': 'تک‌انتخابی',
  'Checkbox': 'کادر انتخاب',
  'Multi-select': 'چندانتخابی',
  'Advanced': 'پیشرفته',
  'File upload': 'بارگذاری فایل',
  'Search': 'جستجو',
  'Grid view': 'نمای شبکه‌ای',
  'Button': 'دکمه',
  'Layout': 'چیدمان',
  'Group': 'گروه',
  'Container': 'بخش',
  'Content': 'محتوا',
  'Spacer': 'فاصله‌گذار',
  'Custom': 'سفارشی',
  'Enter text': 'متن را وارد کنید',
  'Enter your answer': 'پاسخ خود را وارد کنید',
  'Enter a number': 'یک عدد وارد کنید',
  'Enter phone number': 'شماره تلفن را وارد کنید',
  'Enter password': 'رمز عبور را وارد کنید',
  'Select an option': 'یک گزینه را انتخاب کنید',
  'Select options': 'گزینه‌ها را انتخاب کنید',
  'Option {number}': 'گزینهٔ {number}',
  'I agree': 'موافقم',
  'Add your content here': 'محتوا را اینجا وارد کنید',
  'This form could not render. Check the field settings and schema.': 'نمایش فرم ممکن نیست. تنظیمات فیلدها و ساختار فرم را بررسی کنید.',
}

function createI18n(locale: Locale, messages?: Messages) {
  const format = new Intl.NumberFormat(locale, { useGrouping: false })
  const number = (value: number) => format.format(value)
  const catalog: Messages = { ...(locale === 'fa' ? fa : {}), ...messages }
  const t: Translate = (key, values) => {
    const template = Object.hasOwn(catalog, key) ? catalog[key] : key
    if (!values) return template
    return template.replace(/\{(\w+)\}/g, (token, name) => {
      if (!Object.hasOwn(values, name)) return token
      const value = values[name]
      return typeof value === 'number' ? number(value) : value
    })
  }
  const dir = locale === 'fa' ? 'rtl' as const : 'ltr' as const
  return { locale, dir, t, number }
}

const I18nContext = createContext(createI18n('en'))

export function useI18n() {
  return useContext(I18nContext)
}

export function I18nProvider({ locale = 'en', messages, children }: {
  locale?: Locale
  messages?: Messages
  children: ReactNode
}) {
  const i18n = useMemo(() => createI18n(locale, messages), [locale, messages])
  return <I18nContext.Provider value={i18n}>{children}</I18nContext.Provider>
}
