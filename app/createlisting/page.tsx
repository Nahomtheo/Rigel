'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import CompressImage from '../../lib/imgcomprssion';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { 
  Upload, 
  X, 
  MapPin, 
  Tag, 
  DollarSign, 
  FileText,
  ChevronDown,
} from 'lucide-react';
import Image from 'next/image';
import LogoLoader from '../components/LogoLoader';
import { categoryConfig, categoryImages } from '@/lib/listingCategories';

const MapLocationPicker = dynamic(
  () => import('../components/MapLocationPicker'),
  { ssr: false }
);

const ethiopianRegions = [
  'Addis Ababa',
  'Oromia',
  'Amhara',
  'Tigray',
  'Somali',
  'Afar',
  'Benishangul-Gumuz',
  'Gambela',
  'Harari',
  'Sidama',
  'Southern Nations, Nationalities, and Peoples',
];

const ethiopianCities = {
  'Addis Ababa': ['Addis Ababa'],
  'Oromia': ['Adama', 'Jimma', 'Bishoftu', 'Nekemte', 'Ambo', 'Shashamane', 'Harar'],
  'Amhara': ['Bahir Dar', 'Gondar', 'Dessie', 'Debre Markos', 'Kombolcha'],
  'Tigray': ['Mekelle', 'Axum', 'Adwa', 'Shire'],
  'Somali': ['Jijiga', 'Dire Dawa'],
  'Afar': ['Semera', 'Asayita'],
  'Benishangul-Gumuz': ['Assosa', 'Bambasi'],
  'Gambela': ['Gambela'],
  'Harari': ['Harar'],
  'Sidama': ['Hawassa', 'Dilla'],
  'Southern Nations, Nationalities, and Peoples': ['Arba Minch', 'Jinka', 'Turmi', 'Wolayita Sodo'],
};

export default function CreateListingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [imagesTouched, setImagesTouched] = useState(false);
  const [imageInputError, setImageInputError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    pricePeriod: 'sale',
    discountedPrice: '',
    category: '',
    subcategory: '',
    isElectric: false,
    location: {
      city: '',
      region: '',
      subcity: '',
      woreda: '',
      landmark: '',
      lat: null as number | null,
      lng: null as number | null,
    },
  });

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);

    setImagesTouched(true);
    if (files.length + images.length > 8) {
      setImageInputError('You can upload up to 8 images.');
      e.target.value = '';
      return;
    }

    setImageInputError('');
    await CompressImage(files);
    setImages(prev => [...prev, ...files]);
    
    // Create previews
    const newPreviews = files.map(file => URL.createObjectURL(file));
    setImagePreviews(prev => [...prev, ...newPreviews]);
  };

  const removeImage = (index: number) => {
    setImagesTouched(true);
    setImageInputError('');
    setImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const handleCategoryChange = (category: string) => {
    setTouchedFields((previous) => ({ ...previous, category: true, subcategory: true }));
    setFormData(prev => ({
      ...prev,
      category,
      subcategory: '',
      isElectric: false,
      pricePeriod: category === 'rental' ? 'day' : 'sale',
    }));
  };

  const validationErrors: Record<string, string> = {};
  if (formData.title.trim().length <= 3) {
    validationErrors.title = 'Title must contain more than 3 characters.';
  } else if (formData.title.length > 120) {
    validationErrors.title = 'Title must be 120 characters or fewer.';
  }
  if (formData.description.trim().length < 5) {
    validationErrors.description = 'Description must be at least 5 characters.';
  } else if (formData.description.length > 5000) {
    validationErrors.description = 'Description must be 5,000 characters or fewer.';
  }

  const priceValue = Number(formData.price);
  if (!formData.price.trim() || !Number.isFinite(priceValue) || priceValue <= 0) {
    validationErrors.price = 'Enter a price greater than 0.';
  }
  if (formData.discountedPrice.trim()) {
    const discountedPriceValue = Number(formData.discountedPrice);
    if (!Number.isFinite(discountedPriceValue) || discountedPriceValue <= 0) {
      validationErrors.discountedPrice = 'Discounted price must be greater than 0.';
    } else if (Number.isFinite(priceValue) && discountedPriceValue >= priceValue) {
      validationErrors.discountedPrice = 'Discounted price must be lower than the regular price.';
    }
  }

  const category = categoryConfig[formData.category as keyof typeof categoryConfig];
  if (!category) {
    validationErrors.category = 'Choose a category.';
  } else if (!category.subcategories.some((option) => option.value === formData.subcategory)) {
    validationErrors.subcategory = 'Choose a subcategory.';
  }
  if (!formData.location.region) validationErrors.region = 'Choose a region.';
  if (!formData.location.city) validationErrors.city = 'Choose a city.';

  const getFieldError = (field: string) =>
    submitAttempted || touchedFields[field] ? validationErrors[field] : undefined;
  const markFieldTouched = (field: string) => {
    setTouchedFields((previous) => ({ ...previous, [field]: true }));
  };
  const renderFieldError = (field: string) => {
    const error = getFieldError(field);
    return error ? (
      <p id={`${field}-error`} className="mt-1 text-xs text-red-400" aria-live="polite">
        {error}
      </p>
    ) : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setTouchedFields({
      title: true,
      description: true,
      price: true,
      discountedPrice: true,
      category: true,
      subcategory: true,
      region: true,
      city: true,
    });
    setImagesTouched(true);

    if (!session) {
      alert('Please login to create a listing');
      router.push('/login');
      return;
    }

    if (Object.keys(validationErrors).length > 0) {
      const firstInvalidField = Object.keys(validationErrors)[0];
      const field = document.getElementById(`${firstInvalidField}-input`);
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      field?.focus({ preventScroll: true });
      return;
    }

    if (images.length < 1 || images.length > 8) {
      setImageInputError('Upload between 1 and 8 images.');
      const imageSection = document.getElementById('images-input');
      imageSection?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setImageInputError('');

    setLoading(true);

    try {
      // Upload images to Cloudflare R2
      const resp = await fetch("/api/cloudflare-r2/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          folder: "listings",
          files: images.map((file: File) => ({
            name: file.name,
            type: file.type,
            size: file.size,
          })),
        }),
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not prepare image upload');

      const allImg = await Promise.all(
        data.data.map(
          async (
            img: {
              UploadUrl: string;
              key: string;
            },
            index: number
          ) => {
            const uploadResponse = await fetch(img.UploadUrl, {
              method: "PUT",
              headers: {
                "Content-Type": images[index].type,
              },
              body: images[index],
            });

            if (!uploadResponse.ok) {
              throw new Error(`Failed to upload ${images[index].name}`);
            }

            return {
              url: `${process.env.NEXT_PUBLIC_R2_PUBLIC_URL}/${img.key}`,
              publicId: img.key,
            };
          }
        )
      );

      // Generate search keywords
      const searchKeywords = generateSearchKeywords(formData);

      // Create listing
      const response = await fetch('/api/listings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          price: parseFloat(formData.price),
          pricePeriod: formData.category === 'rental' ? formData.pricePeriod : 'sale',
          discountedPrice: formData.discountedPrice ? parseFloat(formData.discountedPrice) : null,
          images: allImg,
          searchKeywords,
        }),
      });

      if (response.ok) {
        router.push('/');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to create listing');
      }
    } catch (error) {
      console.error('Error creating listing:', error);
      alert('Failed to create listing');
    } finally {
      setLoading(false);
    }
  };

  const generateSearchKeywords = (data: typeof formData) => {
    const keywords = new Set<string>();
    
    if (data.category) keywords.add(data.category);
    if (data.subcategory) {
      keywords.add(data.subcategory);
      keywords.add(data.subcategory.replace('_', ' '));
    }
    
    if (data.location.city) keywords.add(data.location.city);
    if (data.location.region) keywords.add(data.location.region);
    if (data.location.subcity) keywords.add(data.location.subcity);
    
    if (data.isElectric) {
      keywords.add('electric');
      keywords.add('ev');
      keywords.add('hybrid');
      keywords.add('eco-friendly');
    }
    
    data.title.split(' ').forEach(word => {
      if (word.length > 2) keywords.add(word.toLowerCase());
    });
    
    return Array.from(keywords);
  };

  if (status === 'loading') {
    return <LogoLoader label="Loading..." />;
  }

  return (
    <div className="min-h-screen bg-[#0d0a08] text-stone-100 pt-[var(--page-top)] pb-28 md:pb-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-amber-50">Create New Listing</h1>
          <p className="mt-2 text-amber-200/60">List your item for sale or rent</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          {/* Category Selection */}
          <div className="bg-[#18130e] rounded-xl border border-amber-900/30 p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-amber-100 mb-4">Category <span className="text-red-400">*</span></h2>
            <details id="category-input" className="group relative">
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-xl border border-amber-900/30 bg-[#211a14] px-3 py-2.5 transition-colors hover:border-amber-700/50 focus:outline-none focus:ring-2 focus:ring-amber-500 [&::-webkit-details-marker]:hidden">
                {formData.category ? (
                  <Image
                    src={categoryImages[formData.category as keyof typeof categoryConfig]}
                    alt=""
                    width={44}
                    height={44}
                    className="h-11 w-11 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#18130e] text-amber-400">
                    <Tag className="h-5 w-5" />
                  </span>
                )}
                <span className="flex-1 text-left text-sm font-medium text-stone-100">
                  {formData.category
                    ? categoryConfig[formData.category as keyof typeof categoryConfig].label
                    : 'Choose a category'}
                </span>
                <ChevronDown className="h-5 w-5 text-amber-300 transition-transform group-open:rotate-180" />
              </summary>

              <div className="absolute left-0 right-0 z-30 mt-2 grid max-h-80 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-amber-900/40 bg-[#18130e] p-3 shadow-2xl sm:grid-cols-3">
                {Object.entries(categoryConfig).map(([key, config]) => {
                  const categoryKey = key as keyof typeof categoryConfig;
                  const isSelected = formData.category === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={(event) => {
                        handleCategoryChange(key);
                        const dropdown = event.currentTarget.closest('details');
                        if (dropdown) dropdown.open = false;
                      }}
                      className={`flex min-w-0 items-center gap-2 rounded-lg border p-2 text-left transition-colors ${
                        isSelected
                          ? 'border-amber-500/70 bg-amber-500/15 text-amber-100'
                          : 'border-amber-900/20 bg-[#211a14] text-stone-300 hover:border-amber-700/50 hover:bg-[#282018]'
                      }`}
                    >
                      <Image
                        src={categoryImages[categoryKey]}
                        alt=""
                        width={40}
                        height={40}
                        className="h-10 w-10 shrink-0 rounded-md object-cover"
                      />
                      <span className="truncate text-xs font-medium sm:text-sm">{config.label}</span>
                    </button>
                  );
                })}
              </div>
            </details>
            <p className="mt-1 text-xs text-stone-400">Required. Choose a category.</p>
            {renderFieldError('category')}

            {formData.category && (
              <div className="mt-6">
                <label className="block text-sm font-medium text-amber-200/80 mb-2">
                  Subcategory <span className="text-red-400">*</span>
                </label>
                <select
                  id="subcategory-input"
                  value={formData.subcategory}
                  onChange={(e) => {
                    markFieldTouched('subcategory');
                    setFormData(prev => ({ ...prev, subcategory: e.target.value }));
                  }}
                  aria-invalid={Boolean(getFieldError('subcategory'))}
                  aria-describedby={getFieldError('subcategory') ? 'subcategory-error' : undefined}
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                  required
                >
                  <option value="" className="text-stone-400">Select subcategory</option>
                  {category.subcategories.map(sub => (
                    <option key={sub.value} value={sub.value} className="text-stone-100 bg-[#18130e]">
                      {sub.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-stone-400">Required. Choose a subcategory for your selected category.</p>
                {renderFieldError('subcategory')}

                {/* Electric Vehicle Toggle */}
                {(formData.category === 'car' || formData.category === 'rental') && (
                  <div className="mt-4 flex items-center">
                    <input
                      type="checkbox"
                      id="isElectric"
                      checked={formData.isElectric}
                      onChange={(e) => setFormData(prev => ({ ...prev, isElectric: e.target.checked }))}
                      className="h-4 w-4 text-amber-500 bg-[#211a14] border-amber-900/40 rounded focus:ring-amber-500 accent-amber-500"
                    />
                    <label htmlFor="isElectric" className="ml-2 block text-sm text-stone-300">
                      This is an electric or hybrid vehicle
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Basic Information */}
          <div className="bg-[#18130e] rounded-xl border border-amber-900/30 p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-amber-100 mb-4">Basic Information</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-amber-200/80 mb-2">
                  <                  Tag className="inline w-4 h-4 mr-1 text-amber-400/70" />
                  Title <span className="text-red-400">*</span>
                </label>
                <input
                  id="title-input"
                  type="text"
                  value={formData.title}
                  onChange={(e) => {
                    markFieldTouched('title');
                    setFormData(prev => ({ ...prev, title: e.target.value }));
                  }}
                  aria-invalid={Boolean(getFieldError('title'))}
                  aria-describedby={getFieldError('title') ? 'title-error' : undefined}
                  placeholder="e.g., Toyota Camry 2020, 2BR Apartment in Bole"
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                  required
                />
                <p className="mt-1 text-xs text-stone-400">Required. Must contain more than 3 characters (max 120).</p>
                {renderFieldError('title')}
              </div>
              <div>
                <label className="block text-sm font-medium text-amber-200/80 mb-2">
                  <                  FileText className="inline w-4 h-4 mr-1 text-amber-400/70" />
                  Description <span className="text-red-400">*</span>
                </label>
                <textarea
                  id="description-input"
                  value={formData.description}
                  onChange={(e) => {
                    markFieldTouched('description');
                    setFormData(prev => ({ ...prev, description: e.target.value }));
                  }}
                  aria-invalid={Boolean(getFieldError('description'))}
                  aria-describedby={getFieldError('description') ? 'description-error' : undefined}
                  placeholder="Describe your item in detail..."
                  rows={4}
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500 resize-none"
                  required
                />
                <p className="mt-1 text-xs text-stone-400">Required. Must contain at least 5 characters (max 5,000).</p>
                {renderFieldError('description')}
              </div>

              <div>
                <label className="block text-sm font-medium text-amber-200/80 mb-2">
                  <DollarSign className="inline w-4 h-4 mr-1 text-amber-400/70" />
                  {formData.category === 'rental' ? 'Rental rate (ETB)' : 'Sale price (ETB)'} <span className="text-red-400">*</span>
                </label>
                <input
                  id="price-input"
                  type="number"
                  value={formData.price}
                  onChange={(e) => {
                    markFieldTouched('price');
                    markFieldTouched('discountedPrice');
                    setFormData(prev => ({ ...prev, price: e.target.value }));
                  }}
                  aria-invalid={Boolean(getFieldError('price'))}
                  aria-describedby={getFieldError('price') ? 'price-error' : undefined}
                  placeholder="0.00"
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                  required
                />
                <p className="mt-1 text-xs text-stone-400">Required. Must be greater than 0.</p>
                {renderFieldError('price')}
              </div>
              <div>
                {formData.category === 'rental' && (
                  <div>
                    <label className="block text-sm font-medium text-amber-200/80 mb-2">Rate period</label>
                    <select
                      value={formData.pricePeriod}
                      onChange={(e) => setFormData(prev => ({ ...prev, pricePeriod: e.target.value }))}
                      className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                      required
                    >
                      <option value="day">Per day</option>
                      <option value="week">Per week</option>
                      <option value="month">Per month</option>
                      <option value="night">Per night</option>
                      <option value="event">Per event</option>
                    </select>
                  </div>
                )}
                <label className="block text-sm font-medium text-amber-200/80 mb-2">Discounted price (ETB, optional)</label>
                <input
                  id="discountedPrice-input"
                  type="number"
                  min="0"
                  value={formData.discountedPrice}
                  onChange={(e) => {
                    markFieldTouched('discountedPrice');
                    setFormData(prev => ({ ...prev, discountedPrice: e.target.value }));
                  }}
                  aria-invalid={Boolean(getFieldError('discountedPrice'))}
                  aria-describedby={getFieldError('discountedPrice') ? 'discountedPrice-error' : undefined}
                  placeholder="Leave blank for no discount"
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                />
                <p className="mt-1 text-xs text-stone-400">Optional. Must be greater than 0 and lower than the regular price to show a discount.</p>
                {renderFieldError('discountedPrice')}
              </div>
            </div>
          </div>

          {/* Location */}
          <div className="bg-[#18130e] rounded-xl border border-amber-900/30 p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-amber-100 mb-4">
              <MapPin className="inline w-5 h-5 mr-1 text-amber-400/70" />
              Location
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-amber-200/80 mb-2">Region <span className="text-red-400">*</span></label>
                <select
                  id="region-input"
                  value={formData.location.region}
                  onChange={(e) => {
                    markFieldTouched('region');
                    markFieldTouched('city');
                    setFormData(prev => ({ 
                      ...prev, 
                      location: { ...prev.location, region: e.target.value, city: '' }
                    }));
                  }}
                  aria-invalid={Boolean(getFieldError('region'))}
                  aria-describedby={getFieldError('region') ? 'region-error' : undefined}
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                  required
                >
                  <option value="" className="text-stone-400">Select region</option>
                  {ethiopianRegions.map(region => (
                    <option key={region} value={region} className="text-stone-100 bg-[#18130e]">{region}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-stone-400">Required. Choose a region.</p>
                {renderFieldError('region')}
              </div>

              <div>
                <label className="block text-sm font-medium text-amber-200/80 mb-2">City <span className="text-red-400">*</span></label>
                <select
                  id="city-input"
                  value={formData.location.city}
                  onChange={(e) => {
                    markFieldTouched('city');
                    setFormData(prev => ({ 
                      ...prev, 
                      location: { ...prev.location, city: e.target.value }
                    }));
                  }}
                  aria-invalid={Boolean(getFieldError('city'))}
                  aria-describedby={getFieldError('city') ? 'city-error' : undefined}
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                  required
                >
                  <option value="" className="text-stone-400">Select city</option>
                  {formData.location.region && ethiopianCities[formData.location.region as keyof typeof ethiopianCities]?.map(city => (
                    <option key={city} value={city} className="text-stone-100 bg-[#18130e]">{city}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-stone-400">Required. Choose a city in the selected region.</p>
                {renderFieldError('city')}
              </div>

              <div>
                <label className="block text-sm font-medium text-amber-200/80 mb-2">Subcity</label>
                <input
                  type="text"
                  value={formData.location.subcity}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    location: { ...prev.location, subcity: e.target.value }
                  }))}
                  placeholder="e.g., Bole, Kazanchis"
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-amber-200/80 mb-2">Woreda</label>
                <input
                  type="text"
                  value={formData.location.woreda}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    location: { ...prev.location, woreda: e.target.value }
                  }))}
                  placeholder="e.g., 01, 02, 03"
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-amber-200/80 mb-2">Landmark</label>
                <input
                  type="text"
                  value={formData.location.landmark}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    location: { ...prev.location, landmark: e.target.value }
                  }))}
                  placeholder="e.g., Near Friendship Mall, Opposite to Bank"
                  className="w-full px-4 py-3 bg-[#211a14] border border-amber-900/30 text-stone-100 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all placeholder:text-stone-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-amber-200/80 mb-2">
                  Pin exact location <span className="text-stone-500">(optional)</span>
                </label>
                <MapLocationPicker
                  lat={formData.location.lat}
                  lng={formData.location.lng}
                  onChange={(lat, lng) =>
                    setFormData(prev => ({
                      ...prev,
                      location: { ...prev.location, lat, lng },
                    }))
                  }
                />
                <p className="mt-2 text-xs text-stone-500">
                  {formData.location.lat && formData.location.lng
                    ? `Selected: ${formData.location.lat.toFixed(5)}, ${formData.location.lng.toFixed(5)}`
                    : 'Click on the map to drop a pin for your exact location.'}
                </p>
              </div>
            </div>
          </div>

          {/* Images */}
          <div className="bg-[#18130e] rounded-xl border border-amber-900/30 p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-amber-100 mb-2">Images <span className="text-red-400">*</span></h2>
            <p className="text-sm text-stone-400 mb-4">Required. Upload 1 to 8 images. First image will be the cover.</p>
            {(imagesTouched || submitAttempted) && imageInputError && (
              <p className="mb-3 text-xs text-red-400" aria-live="polite">{imageInputError}</p>
            )}
            
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {imagePreviews.map((preview, index) => (
                <div key={index} className="relative aspect-square rounded-lg overflow-hidden bg-[#211a14] border border-amber-900/30">
                  <Image
                    src={preview}
                    alt={`Upload ${index + 1}`}
                    fill
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors shadow-sm"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  {index === 0 && (
                    <span className="absolute bottom-1 left-1 px-2 py-0.5 bg-amber-500 text-stone-950 text-xs font-bold rounded">
                      Cover
                    </span>
                  )}
                </div>
              ))}
              
              {images.length < 8 && (
                <label
                  id="images-input"
                  className="aspect-square rounded-lg border-2 border-dashed border-amber-900/40 bg-[#211a14]/60 flex flex-col items-center justify-center cursor-pointer hover:border-amber-500/60 hover:bg-[#282018] transition-colors"
                >
                  <Upload className="w-8 h-8 text-amber-400/60 mb-2" />
                  <span className="text-sm text-stone-300 font-medium">Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end space-x-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-3 border border-amber-900/40 rounded-lg text-stone-300 bg-[#211a14] hover:bg-[#282018] transition-colors font-medium shadow-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 hover:from-amber-400 hover:to-amber-500 transition-colors font-bold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-amber-950/40"
            >
              {loading ? 'Creating...' : 'Create Listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
