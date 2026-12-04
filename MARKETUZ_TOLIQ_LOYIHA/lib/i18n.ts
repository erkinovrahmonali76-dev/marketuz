import { cookies } from 'next/headers'

export type Lang = 'uz' | 'ru'

const dict = {
  uz: {
    search: 'Mahsulot qidirish...',
    sell: 'E‘lon berish',
    favorites: 'Sevimlilar',
    cart: 'Savat',
    chat: 'Xabarlar',
    notifications: 'Bildirishnomalar',
    login: 'Kirish',
    profile: 'Kabinet',
    home: 'Bosh sahifa',
    categories: 'Kategoriyalar',
    latest: 'Yangi e‘lonlar',
    popular: 'Ommabop',
    all: 'Barchasi',
    heroTitle: 'O‘zbekistonning ochiq bozori',
    heroText: 'Sotish va sotib olish — bitta joyda. E‘loningizni bepul joylang, xaridor bilan to‘g‘ridan-to‘g‘ri gaplashing.',
    startSelling: 'Sotishni boshlash',
    browse: 'Mahsulotlarni ko‘rish',
    empty: 'Hozircha e‘lonlar yo‘q',
    emptyText: 'Birinchi bo‘lib e‘lon joylang — tekshiruvdan so‘ng shu yerda chiqadi.',
  },
  ru: {
    search: 'Поиск товаров...',
    sell: 'Подать объявление',
    favorites: 'Избранное',
    cart: 'Корзина',
    chat: 'Сообщения',
    notifications: 'Уведомления',
    login: 'Войти',
    profile: 'Кабинет',
    home: 'Главная',
    categories: 'Категории',
    latest: 'Новые объявления',
    popular: 'Популярное',
    all: 'Все',
    heroTitle: 'Открытый рынок Узбекистана',
    heroText: 'Продавайте и покупайте в одном месте. Размещайте объявления бесплатно и общайтесь с покупателем напрямую.',
    startSelling: 'Начать продавать',
    browse: 'Смотреть товары',
    empty: 'Пока нет объявлений',
    emptyText: 'Разместите первое объявление — после проверки оно появится здесь.',
  },
} as const

export type DictKey = keyof (typeof dict)['uz']

export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get('lang')?.value
  return value === 'ru' ? 'ru' : 'uz'
}

export async function getT() {
  const lang = await getLang()
  return { lang, t: (key: DictKey) => dict[lang][key] }
}
