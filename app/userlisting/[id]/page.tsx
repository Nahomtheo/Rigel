'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  Upload,
  X,
  MapPin,
  Tag,
  DollarSign,
  FileText,
  Loader2,
  ChevronDown,
  ChevronLeft,
  Trash2,
} from 'lucide-react';
import Image from 'next/image';
import LogoLoader from '@/app/components/LogoLoader';
import { categoryConfig, categoryImages } from '@/lib/listingCategories';

const MapLocationPicker = dynamic(
  () => import('@/app/components/MapLocationPicker'),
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

const ethiopianCities: Record<string, string[]> = {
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

const inputClasses =
  "w-full px-4 py-3 bg-[#120f06]/40 border border-neutral-800 rounded-xl text-sm text-neutral-100 placeholder:text-neutral-600 outline-none focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/30 transition-all";

const labelClasses =
  "block text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2";

const sectionClasses =
  "bg-[#120f06]/50 backdrop-blur-md rounded-2xl border border-neutral-800/70 p-6 shadow-lg shadow-black/30";

const sectionTitleClasses =
  "text-lg font-semibold text-neutral-100 mb-5 flex items-center gap-2";

interface ExistingImage {
  url: string;
  publicId: string;
}

type ListingImageData = string | {
  url?: string;
  publicId?: string;
  public_id?: string;
  publicid?: string;
};

export default function UpdateListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [dataLoading, setDataLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [existingImages, setExistingImages] = useState<ExistingImage[]>([]);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [imagesTouched, setImagesTouched] = useState(false);
  const [imageInputError, setImageInputError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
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

  const validationErrors: Record<string, string> = {};
  if (formData.title.trim().length <= 3) {
    validationErrors.title = 'Title must contain more than 3 characters.';
  } else if (formData.title.length > 120) {
    validationErrors.title = 'Keep the title to 120 characters or fewer.';
  }
  if (formData.description.trim().length < 5) {
    validationErrors.description = 'Enter a description with at least 5 characters.';
  } else if (formData.description.length > 5000) {
    validationErrors.description = 'Keep the description to 5,000 characters or fewer.';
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
  } else if (!category.subcategories.some((subcategory) => subcategory.value === formData.subcategory)) {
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

  useEffect(() => {
    let cancelled = false;
    const loadListing = async () => {
      const { id } = await params;
      try {
        const res = await fetch(`/api/listing/${id}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (cancelled) return;
          setFormData({
            title: data.title || '',
            description: data.description || '',
            price: data.price != null ? String(data.price) : '',
            discountedPrice: data.discountedPrice != null ? String(data.discountedPrice) : '',
            category: data.category || '',
            subcategory: data.subcategory || '',
            isElectric: data.isElectric || false,
            location: {
              city: data.location?.city || '',
              region: data.location?.region || '',
              subcity: data.location?.subcity || '',
              woreda: data.location?.woreda || '',
              landmark: data.location?.landmark || '',
              lat: data.location?.lat ?? null,
              lng: data.location?.lng ?? null,
            },
          });
          setExistingImages(
            (data.images || []).map((img: ListingImageData) => {
              if (typeof img === 'string') return { url: img, publicId: '' };
              return {
                url: img.url || '',
                publicId: img.publicId ?? img.public_id ?? img.publicid ?? '',
              };
            })
          );
        } else {
          const data = await res.json().catch(() => ({}));
          setLoadError(data.error || "Could not load this listing. Please try again.");
        }
      } catch (error) {
        console.error('Error loading listing:', error);
        setLoadError("Could not load this listing. Check your connection and try again.");
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };
    loadListing();
    return () => {
      cancelled = true;
    };
  }, [params]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setImagesTouched(true);
    if (files.length + images.length + existingImages.length > 10) {
      setImageInputError('You can have up to 10 images total.');
      e.target.value = '';
      return;
    }

    setImageInputError('');
    setImages(prev => [...prev, ...files]);

    const newPreviews = files.map(file => URL.createObjectURL(file));
    setImagePreviews(prev => [...prev, ...newPreviews]);
  };

  const removeImage = (index: number) => {
    setImagesTouched(true);
    setImageInputError('');
    setImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingImage = (index: number) => {
    setImagesTouched(true);
    setImageInputError('');
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleCategoryChange = (category: string) => {
    markFieldTouched('category');
    markFieldTouched('subcategory');
    setFormData(prev => ({
      ...prev,
      category,
      subcategory: '',
      isElectric: false,
    }));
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
    const listing = await params;
    const listingId = listing.id;

    if (!session) {
      alert('Please login to update a listing');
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

    if (images.length + existingImages.length < 1 || images.length + existingImages.length > 10) {
      setImagesTouched(true);
      const imageSection = document.getElementById('images-input');
      imageSection?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setLoading(true);

    try {
      const imagesObj = await Promise.all(
        images.map(async (file) => {
          const uploadData = new FormData();
          uploadData.append('file', file);
          uploadData.append('upload_preset', 'ml_default');

          const response = await fetch(
            `https://api.cloudinary.com/v1_1/djwhv46pa/image/upload`,
            {
              method: 'POST',
              body: uploadData,
            }
          );

          const data = await response.json();
          if (!response.ok || typeof data.secure_url !== 'string' || typeof data.public_id !== 'string') {
            throw new Error(data.error?.message || 'An image could not be uploaded. Please try again.');
          }
          return { url: data.secure_url, publicId: data.public_id };
        })
      );

      const searchKeywords = generateSearchKeywords(formData);

      const response = await fetch('/api/listings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          id: listingId,
          price: parseFloat(formData.price),
          discountedPrice: formData.discountedPrice ? parseFloat(formData.discountedPrice) : null,
          images: [...existingImages, ...imagesObj],
          searchKeywords,
        }),
      });

      if (response.ok) {
        router.push('/userlisting');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to update listing');
      }
    } catch (error) {
      console.error('Error updating listing:', error);
      alert(error instanceof Error ? error.message : 'Failed to update listing');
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

  if (status === 'loading' || dataLoading) {
    return <LogoLoader label="Loading..." />;
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#040401] px-4 pt-[var(--page-top)] text-neutral-100">
        <div className="mx-auto max-w-xl rounded-2xl border border-red-900/40 bg-[#120f06] p-6">
          <p role="alert" className="text-sm text-red-300">{loadError}</p>
          <Link href="/userlisting" className="mt-4 inline-flex text-sm font-semibold text-[#e0bd4c] hover:text-amber-200">
            Back to My Listings
          </Link>
        </div>
      </div>
    );
  }

  const totalImages = images.length + existingImages.length;
  const visibleImageError = imageInputError || (
    submitAttempted || imagesTouched
      ? totalImages < 1
        ? 'Add at least one image.'
        : totalImages > 10
          ? 'Keep the total number of images to 10 or fewer.'
          : ''
      : ''
  );
  const submitBlockMessage = submitAttempted
    ? Object.values(validationErrors)[0] || visibleImageError
    : '';

  return (
    <div className="min-h-screen bg-[#040401] pt-[var(--page-top)]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/userlisting"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 hover:text-[#e0bd4c] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to My Listings
          </Link>

          <div className="mt-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#C9A227]/30 bg-[#1a1506]/60 text-[#e0bd4c] text-[10px] tracking-[0.25em] uppercase font-medium">
              Edit · ማስተካከል
            </span>
            <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-bold text-neutral-100">
              Update Listing
            </h1>
            <p className="mt-2 text-neutral-500 text-sm">Edit your listing details and save your changes.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          {/* Category Selection */}
          <div className={sectionClasses}>
            <h2 className={sectionTitleClasses}>
              <Tag className="w-5 h-5 text-[#e0bd4c]" />
              Category
            </h2>
            <details className="group relative">
              <summary id="category-input" className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-xl border border-neutral-800 bg-[#0c0a03]/40 px-3 py-2.5 transition-colors hover:border-[#C9A227]/50 focus:outline-none focus:ring-2 focus:ring-[#C9A227] [&::-webkit-details-marker]:hidden">
                {formData.category ? (
                  <Image
                    src={categoryImages[formData.category as keyof typeof categoryConfig]}
                    alt=""
                    width={44}
                    height={44}
                    className="h-11 w-11 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#120f06] text-[#e0bd4c]">
                    <Tag className="h-5 w-5" />
                  </span>
                )}
                <span className="flex-1 text-left text-sm font-medium text-neutral-100">
                  {formData.category
                    ? categoryConfig[formData.category as keyof typeof categoryConfig].label
                    : 'Choose a category'}
                </span>
                <ChevronDown className="h-5 w-5 text-[#e0bd4c] transition-transform group-open:rotate-180" />
              </summary>

              <div className="absolute left-0 right-0 z-30 mt-2 grid max-h-80 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-neutral-800 bg-[#120f06] p-3 shadow-2xl sm:grid-cols-3">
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
                          ? 'border-[#C9A227]/70 bg-[#C9A227]/15 text-[#f3d875]'
                          : 'border-neutral-800 bg-[#0c0a03]/70 text-neutral-300 hover:border-neutral-600 hover:bg-neutral-900'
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
            {renderFieldError('category')}

            {formData.category && (
              <div className="mt-6 space-y-5">
                <div>
                  <label className={labelClasses}>Subcategory</label>
                  <select
                    id="subcategory-input"
                    value={formData.subcategory}
                    aria-invalid={Boolean(getFieldError('subcategory'))}
                    aria-describedby="subcategory-error"
                    onChange={(e) => {
                      markFieldTouched('subcategory');
                      setFormData(prev => ({ ...prev, subcategory: e.target.value }));
                    }}
                    className={inputClasses}
                    required
                  >
                    <option value="" className="bg-[#120f06] text-neutral-200">Select subcategory</option>
                    {categoryConfig[formData.category as keyof typeof categoryConfig].subcategories.map(sub => (
                      <option key={sub.value} value={sub.value} className="bg-[#120f06] text-neutral-200">{sub.label}</option>
                    ))}
                  </select>
                  {renderFieldError('subcategory')}
                </div>

                {(formData.category === 'car' || formData.category === 'rental') && (
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.isElectric}
                      onChange={(e) => setFormData(prev => ({ ...prev, isElectric: e.target.checked }))}
                      className="h-4 w-4 accent-[#C9A227] rounded bg-[#120f06] border-neutral-700"
                    />
                    <span className="text-sm text-neutral-300">
                      This is an electric or hybrid vehicle
                    </span>
                  </label>
                )}
              </div>
            )}
          </div>

          {/* Basic Information */}
          <div className={sectionClasses}>
            <h2 className={sectionTitleClasses}>
              <FileText className="w-5 h-5 text-[#e0bd4c]" />
              Basic Information
            </h2>
            <div className="space-y-5">
              <div>
                <label className={labelClasses}>Title</label>
                <input
                  id="title-input"
                  type="text"
                  value={formData.title}
                  aria-invalid={Boolean(getFieldError('title'))}
                  aria-describedby="title-error"
                  onChange={(e) => {
                    markFieldTouched('title');
                    setFormData(prev => ({ ...prev, title: e.target.value }));
                  }}
                  placeholder="e.g., Toyota Camry 2020, 2BR Apartment in Bole"
                  className={inputClasses}
                  required
                />
                {renderFieldError('title')}
              </div>

              <div>
                <label className={labelClasses}>Description</label>
                <textarea
                  id="description-input"
                  value={formData.description}
                  aria-invalid={Boolean(getFieldError('description'))}
                  aria-describedby="description-error"
                  onChange={(e) => {
                    markFieldTouched('description');
                    setFormData(prev => ({ ...prev, description: e.target.value }));
                  }}
                  placeholder="Describe your item in detail..."
                  rows={4}
                  className={`${inputClasses} resize-none`}
                  required
                />
                {renderFieldError('description')}
              </div>

              <div>
                <label className={labelClasses}>
                  <DollarSign className="inline w-3.5 h-3.5 mr-1" />
                  Price (ETB)
                </label>
                <input
                  id="price-input"
                  type="number"
                  value={formData.price}
                  aria-invalid={Boolean(getFieldError('price'))}
                  aria-describedby="price-error"
                  onChange={(e) => {
                    markFieldTouched('price');
                    setFormData(prev => ({ ...prev, price: e.target.value }));
                  }}
                  placeholder="0.00"
                  className={inputClasses}
                  required
                />
                {renderFieldError('price')}
              </div>
              <div>
                <label className={labelClasses}>Discounted price (ETB, optional)</label>
                <input
                  id="discountedPrice-input"
                  type="number"
                  value={formData.discountedPrice}
                  aria-invalid={Boolean(getFieldError('discountedPrice'))}
                  aria-describedby="discountedPrice-error"
                  onChange={(e) => {
                    markFieldTouched('discountedPrice');
                    setFormData(prev => ({ ...prev, discountedPrice: e.target.value }));
                  }}
                  placeholder="Leave blank for no discount"
                  className={inputClasses}
                />
                <p className="mt-1 text-xs text-[var(--soft)]">Must be lower than the regular price.</p>
                {renderFieldError('discountedPrice')}
              </div>
            </div>
          </div>

          {/* Location */}
          <div className={sectionClasses}>
            <h2 className={sectionTitleClasses}>
              <MapPin className="w-5 h-5 text-[#e0bd4c]" />
              Location
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className={labelClasses}>Region</label>
                <select
                  id="region-input"
                  value={formData.location.region}
                  aria-invalid={Boolean(getFieldError('region'))}
                  aria-describedby="region-error"
                  onChange={(e) => {
                    markFieldTouched('region');
                    markFieldTouched('city');
                    setFormData(prev => ({
                      ...prev,
                      location: { ...prev.location, region: e.target.value, city: '' }
                    }));
                  }}
                  className={inputClasses}
                  required
                >
                  <option value="" className="bg-[#120f06] text-neutral-200">Select region</option>
                  {ethiopianRegions.map(region => (
                    <option key={region} value={region} className="bg-[#120f06] text-neutral-200">{region}</option>
                  ))}
                </select>
                {renderFieldError('region')}
              </div>

              <div>
                <label className={labelClasses}>City</label>
                <select
                  id="city-input"
                  value={formData.location.city}
                  aria-invalid={Boolean(getFieldError('city'))}
                  aria-describedby="city-error"
                  onChange={(e) => {
                    markFieldTouched('city');
                    setFormData(prev => ({
                      ...prev,
                      location: { ...prev.location, city: e.target.value }
                    }));
                  }}
                  className={inputClasses}
                  required
                >
                  <option value="" className="bg-[#120f06] text-neutral-200">Select city</option>
                  {formData.location.region && ethiopianCities[formData.location.region]?.map(city => (
                    <option key={city} value={city} className="bg-[#120f06] text-neutral-200">{city}</option>
                  ))}
                </select>
                {renderFieldError('city')}
              </div>

              <div>
                <label className={labelClasses}>Subcity</label>
                <input
                  type="text"
                  value={formData.location.subcity}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    location: { ...prev.location, subcity: e.target.value }
                  }))}
                  placeholder="e.g., Bole, Kazanchis"
                  className={inputClasses}
                />
              </div>

              <div>
                <label className={labelClasses}>Woreda</label>
                <input
                  type="text"
                  value={formData.location.woreda}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    location: { ...prev.location, woreda: e.target.value }
                  }))}
                  placeholder="e.g., 01, 02, 03"
                  className={inputClasses}
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClasses}>Landmark</label>
                <input
                  type="text"
                  value={formData.location.landmark}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    location: { ...prev.location, landmark: e.target.value }
                  }))}
                  placeholder="e.g., Near Friendship Mall, Opposite to Bank"
                  className={inputClasses}
                />
              </div>

              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Pin exact location <span className="text-neutral-600 normal-case font-normal">(optional)</span>
                  </label>
                  {formData.location.lat != null && formData.location.lng != null && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData(prev => ({
                          ...prev,
                          location: { ...prev.location, lat: null, lng: null },
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove pin
                    </button>
                  )}
                </div>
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
                <p className="mt-2 text-xs text-neutral-500">
                  {formData.location.lat != null && formData.location.lng != null
                    ? `Selected: ${formData.location.lat.toFixed(5)}, ${formData.location.lng.toFixed(5)}`
                    : 'Click on the map to drop a pin for your exact location. Without a pin, the city/region is used instead.'}
                </p>
              </div>
            </div>
          </div>

          {/* Images */}
          <div id="images-input" className={sectionClasses}>
            <h2 className={sectionTitleClasses}>
              <Upload className="w-5 h-5 text-[#e0bd4c]" />
              Images
            </h2>
            <p className="text-sm text-neutral-500 mb-5">Upload up to 10 images. The first image will be the cover.</p>
            {visibleImageError && (
              <p id="images-error" className="mb-4 text-xs text-red-400" aria-live="polite">
                {visibleImageError}
              </p>
            )}

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {existingImages.map((img, index) => (
                <div key={`existing-${index}`} className="relative aspect-square rounded-lg overflow-hidden bg-[#0c0a03] border border-neutral-800">
                  <Image
                    src={img.url}
                    alt={`Existing ${index + 1}`}
                    fill
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeExistingImage(index)}
                    className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full hover:bg-red-500 transition-colors"
                    aria-label="Remove image"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  {index === 0 && (
                    <span className="absolute bottom-1 left-1 px-2 py-0.5 bg-[#C9A227] text-black text-[10px] font-bold rounded">
                      Cover
                    </span>
                  )}
                </div>
              ))}

              {imagePreviews.map((preview, index) => (
                <div key={`new-${index}`} className="relative aspect-square rounded-lg overflow-hidden bg-[#0c0a03] border border-neutral-800">
                  <Image
                    src={preview}
                    alt={`Upload ${index + 1}`}
                    fill
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full hover:bg-red-500 transition-colors"
                    aria-label="Remove image"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  {totalImages === 1 && existingImages.length === 0 && (
                    <span className="absolute bottom-1 left-1 px-2 py-0.5 bg-[#C9A227] text-black text-[10px] font-bold rounded">
                      Cover
                    </span>
                  )}
                </div>
              ))}

              {totalImages < 10 && (
                <label className="aspect-square rounded-lg border-2 border-dashed border-neutral-800 flex flex-col items-center justify-center cursor-pointer hover:border-[#C9A227]/50 hover:bg-[#C9A227]/5 transition-colors">
                  <Upload className="w-8 h-8 text-neutral-600 mb-2" />
                  <span className="text-sm text-neutral-500">Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageChange}
                    aria-invalid={Boolean(visibleImageError)}
                    aria-describedby="images-error"
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Submit */}
          <div className="flex flex-col sm:flex-row justify-end gap-3">
            {submitBlockMessage && (
              <p role="alert" className="self-center text-sm text-red-400 sm:mr-auto">
                Fix this before updating: {submitBlockMessage}
              </p>
            )}
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-3 border border-neutral-700 rounded-full text-neutral-300 hover:bg-[#C9A227]/10 hover:border-[#C9A227]/40 transition-colors font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3 bg-[#C9A227] text-black rounded-full hover:bg-[#e2bd42] transition-colors font-bold disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Updating...
                </>
              ) : (
                'Update Listing'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
