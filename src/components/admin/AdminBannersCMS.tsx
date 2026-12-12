import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, 
  Edit3, 
  Trash2, 
  Upload, 
  Image as ImageIcon, 
  CheckCircle, 
  AlertCircle, 
  X, 
  ExternalLink,
  Archive,
  Calendar,
  Eye,
  RefreshCw,
  Tag,
  Maximize2,
  Smartphone,
  Monitor
} from 'lucide-react';
import { PromoBannerItem } from '../../types';
import { 
  subscribeToPromoBanners, 
  addPromoBannerToFirestore, 
  updatePromoBannerInFirestore, 
  deletePromoBannerFromFirestore 
} from '../../lib/firestoreService';
import { OFFICIAL_WA_LINK } from '../../data/packagesData';
import { compressImageFile } from '../../utils/imageCompressor';
import { isValidImageSource, isValidTargetLink } from '../../utils/urlValidation';

export const AdminBannersCMS: React.FC = () => {
  const [banners, setBanners] = useState<PromoBannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('active');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Lightbox Preview Modal
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: string; title: string }>({
    isOpen: false,
    id: '',
    title: ''
  });

  const [formData, setFormData] = useState<Omit<PromoBannerItem, 'id'>>({
    title: '',
    subtitle: '',
    badgeText: 'HOT PROMO BULAN INI',
    imageUrl: '',
    targetLink: OFFICIAL_WA_LINK,
    ctaText: 'Klaim Promo via WhatsApp',
    startDate: '2026-08-01',
    endDate: '2026-12-31',
    isActive: true,
    isArchived: false,
    aspectRatio: 'portrait',
    posterSizeFormat: 'flyer-vertical'
  });

  const [uploadPreview, setUploadPreview] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Status state
  const [isSaving, setIsSaving] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToPromoBanners((items) => {
      setBanners(items);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenCreate = () => {
    setFormError('');
    setModalMode('create');
    setEditingId(null);
    setFormData({
      title: '',
      subtitle: '',
      badgeText: 'HOT PROMO BULAN INI',
      imageUrl: '',
      targetLink: OFFICIAL_WA_LINK,
      ctaText: 'Klaim Promo via WhatsApp',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '2027-12-31',
      isActive: true,
      isArchived: false,
      aspectRatio: 'portrait',
      posterSizeFormat: 'flyer-vertical'
    });
    setUploadPreview('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (banner: PromoBannerItem) => {
    setFormError('');
    setModalMode('edit');
    setEditingId(banner.id);
    setFormData({
      title: banner.title,
      subtitle: banner.subtitle,
      badgeText: banner.badgeText || 'HOT PROMO',
      imageUrl: banner.imageUrl || '',
      targetLink: banner.targetLink || OFFICIAL_WA_LINK,
      ctaText: banner.ctaText || 'Klaim Promo via WhatsApp',
      startDate: banner.startDate || '',
      endDate: banner.endDate || '',
      isActive: !banner.isArchived && banner.isActive !== false,
      isArchived: banner.isArchived === true || banner.isActive === false,
      archivedAt: banner.archivedAt,
      aspectRatio: banner.aspectRatio || 'portrait',
      posterSizeFormat: banner.posterSizeFormat || 'flyer-vertical'
    });
    setUploadPreview(banner.imageUrl || '');
    setIsModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressing(true);
      // Disesuaikan untuk poster flyer tegak (seperti Gambar 4): maxHeight 1600 & maxWidth 1200
      // Mempertahankan teks harga, nama hotel, dan logo maskapai tetap tajam dan terbaca sempurna.
      const compressedBase64 = await compressImageFile(file, 1200, 1600, 0.82);
      setUploadPreview(compressedBase64);
      setFormData(prev => ({ 
        ...prev, 
        imageUrl: compressedBase64,
        aspectRatio: 'portrait',
        posterSizeFormat: 'flyer-vertical'
      }));
    } catch (error) {
      console.error('Error compressing banner image:', error);
      showToast('Gagal memproses gambar. Silakan coba lagi.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      setFormError('Mohon isi Judul Promo.');
      return;
    }
    if (!formData.subtitle.trim()) {
      setFormError('Rincian penawaran wajib diisi.');
      return;
    }

    const imageUrl = uploadPreview.trim() || formData.imageUrl.trim();
    if (!imageUrl) {
      setFormError('Mohon unggah foto poster atau masukkan URL gambar sebelum menyimpan.');
      return;
    }
    if (!isValidImageSource(imageUrl)) {
      setFormError('URL gambar tidak valid. Gunakan URL HTTP(S), path lokal, atau unggah gambar.');
      return;
    }
    if (!formData.startDate || !formData.endDate || formData.endDate < formData.startDate) {
      setFormError('Tanggal mulai dan tanggal akhir wajib valid; tanggal akhir tidak boleh sebelum tanggal mulai.');
      return;
    }
    if (!formData.ctaText?.trim()) {
      setFormError('Teks tombol CTA wajib diisi.');
      return;
    }
    if (!isValidTargetLink(formData.targetLink || '')) {
      setFormError('Tautan tujuan tidak valid. Gunakan URL HTTP(S), path lokal, atau anchor (#).');
      return;
    }
    setFormError('');

    setIsSaving(true);

    const payload: Omit<PromoBannerItem, 'id'> = {
      ...formData,
      title: formData.title.trim(),
      subtitle: formData.subtitle.trim(),
      ctaText: formData.ctaText.trim(),
      targetLink: formData.targetLink.trim(),
      isActive: !formData.isArchived,
      isArchived: Boolean(formData.isArchived),
      imageUrl
    };

    const previousBanner = editingId ? banners.find((banner) => banner.id === editingId) : undefined;
    // Optimistic UI update
    if (editingId) {
      setBanners(prev => prev.map(b => b.id === editingId ? { ...b, ...payload, id: editingId } : b));
    }

    try {
      if (modalMode === 'create') {
        const newId = await addPromoBannerToFirestore(payload);
        setBanners(prev => [{ ...payload, id: newId }, ...prev]);
        showToast('✓ Banner promo baru berhasil diterbitkan!');
      } else if (editingId) {
        await updatePromoBannerInFirestore(editingId, payload);
        showToast('✓ Data banner promo berhasil diperbarui!');
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error saving banner:', err);
      if (previousBanner) {
        setBanners((items) => items.map((banner) => banner.id === previousBanner.id ? previousBanner : banner));
      }
      showToast('Gagal menyimpan banner ke Firestore. Data sebelumnya dipulihkan; silakan coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleArchive = async (banner: PromoBannerItem) => {
    const wasArchived = banner.isArchived === true || banner.isActive === false;
    const updates = {
      isArchived: !wasArchived,
      isActive: wasArchived,
      ...(!wasArchived ? { archivedAt: new Date().toISOString() } : {})
    };
    // Optimistic UI update
    setBanners(prev => prev.map(b => b.id === banner.id ? { ...b, ...updates } : b));
    try {
      await updatePromoBannerInFirestore(banner.id, updates);
      showToast(wasArchived ? '✓ Banner ditayangkan.' : '✓ Banner diarsipkan.');
    } catch (err) {
      console.error('Error toggling banner status:', err);
      // Revert if error
      setBanners(prev => prev.map(b => b.id === banner.id ? banner : b));
      showToast('Gagal mengubah status banner.');
    }
  };

  const handleDeleteBanner = async () => {
    if (!deleteConfirm.id) return;
    setDeleteError('');
    setIsDeleting(true);
    try {
      await deletePromoBannerFromFirestore(deleteConfirm.id);
      showToast('✓ Banner promo berhasil dihapus.');
      setDeleteConfirm({ isOpen: false, id: '', title: '' });
    } catch (err) {
      console.error('Error deleting banner:', err);
      setDeleteError('Gagal menghapus banner dari Firestore. Data tetap tersimpan; periksa koneksi lalu coba lagi.');
    } finally {
      setIsDeleting(false);
    }
  };

  const totalBannersCount = banners.length;
  const activeBannersCount = banners.filter(banner => !banner.isArchived && banner.isActive !== false).length;
  const archivedBannersCount = banners.filter(banner => banner.isArchived === true || banner.isActive === false).length;
  const filteredBanners = banners.filter(banner => {
    const isArchived = banner.isArchived === true || banner.isActive === false;
    if (statusFilter === 'active' && isArchived) return false;
    if (statusFilter === 'archived' && !isArchived) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-5 py-3.5 rounded-2xl bg-[#1A1A1A] text-white shadow-2xl text-xs animate-bounce ${toastMessage.startsWith('Gagal') ? 'border border-rose-500' : 'border border-gray-700'}`}>
          {toastMessage.startsWith('Gagal')
            ? <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            : <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />}
          <span className="font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Action Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-md bg-[#A67C52]/10 text-[#A67C52] text-[11px] font-bold uppercase tracking-wider">
              Brosur &amp; Banner Promosi
            </span>
            <span className="text-xs text-gray-400">•</span>
            <span className="text-xs text-gray-500 font-medium">Ukuran Poster Sesuai Brosur Promo</span>
          </div>
          <h2 className="font-serif-luxury text-xl sm:text-2xl font-bold text-[#1A1A1A]">
            Kelola Poster Promo Umroh
          </h2>
          <p className="text-xs text-gray-500 mt-1 max-w-2xl">
            Atur poster promosi diskon, cashback, atau bonus manasik. Anda dapat mengaktifkan poster untuk langsung ditayangkan di website atau menyimpannya sebagai draft saat promo belum dimulai.
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="px-5 py-3 rounded-xl bg-[#A67C52] hover:bg-[#8E653E] text-white text-xs font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer flex items-center gap-2 flex-shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Upload Poster Promo Baru</span>
        </button>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              statusFilter === 'active'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Tayang di Website</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${
              statusFilter === 'active' ? 'bg-emerald-700 text-white' : 'bg-emerald-200 text-emerald-800'
            }`}>
              {activeBannersCount}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('archived')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              statusFilter === 'archived'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/60'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Diarsipkan (Disimpan)</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${
              statusFilter === 'archived' ? 'bg-amber-700 text-white' : 'bg-amber-200 text-amber-900'
            }`}>
              {archivedBannersCount}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#1A1A1A] text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <span>Semua Banner</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${
              statusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'
            }`}>
              {totalBannersCount}
            </span>
          </button>
        </div>

        <div className="text-[11px] text-gray-500 font-medium hidden md:block">
          {statusFilter === 'active' && 'Menampilkan banner yang aktif tayang di website.'}
          {statusFilter === 'archived' && 'Menampilkan banner arsip yang tidak tayang di website.'}
          {statusFilter === 'all' && 'Menampilkan semua banner tayang dan arsip.'}
        </div>
      </div>

      {/* Banners List */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-gray-200">
          <RefreshCw className="w-6 h-6 text-[#A67C52] animate-spin mx-auto mb-2" />
          <p className="text-xs text-gray-500">Memuat poster promo...</p>
        </div>
      ) : banners.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-gray-300">
          <ImageIcon className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-gray-700">Belum ada poster promo tersimpan.</p>
          <p className="text-xs text-gray-400 mt-1">Klik tombol "+ Upload Poster Promo Baru" untuk menambahkan poster atau flyer promo Anda.</p>
        </div>
      ) : filteredBanners.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-gray-200">
          <ImageIcon className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-gray-700">Tidak ada banner pada status ini.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBanners.map((banner) => (
            <div
              key={banner.id}
              className={`p-5 rounded-2xl border transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-5 ${
                !banner.isArchived && banner.isActive !== false
                  ? 'bg-white border-gray-200 shadow-sm' 
                  : 'bg-gray-50 border-gray-200 opacity-80'
              }`}
            >
              {/* Preview Thumbnail with proper aspect ratio container */}
              <div className="flex items-center gap-4 w-full md:w-auto">
                <div 
                  onClick={() => banner.imageUrl && setLightboxImage({ url: banner.imageUrl, title: banner.title })}
                  className={`rounded-xl bg-neutral-900 overflow-hidden flex-shrink-0 relative border border-gray-300 group shadow-xs ${banner.imageUrl ? 'cursor-pointer' : ''} ${
                    banner.aspectRatio === 'landscape' 
                      ? 'w-28 h-20' 
                      : 'w-20 h-28 sm:w-24 sm:h-32'
                  }`}
                  title="Klik untuk melihat poster ukuran penuh"
                >
                  {banner.imageUrl ? (
                    <>
                      <img
                        src={banner.imageUrl}
                        alt={banner.title}
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                        <Maximize2 className="w-4 h-4" />
                      </div>
                    </>
                  ) : (
                    <ImageIcon className="w-6 h-6 text-gray-400" />
                  )}

                  {!banner.isArchived && banner.isActive !== false ? (
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                      TAYANG
                    </span>
                  ) : (
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-bold">
                      DIARSIPKAN
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-[#A67C52]/15 text-[#A67C52] text-[10px] font-extrabold uppercase tracking-wider">
                      {banner.badgeText || 'HOT PROMO'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-[10px] font-medium">
                      {banner.aspectRatio === 'landscape' ? 'Spanduk 16:9' : 'Poster Flyer Tegak (4:5)'}
                    </span>
                    {banner.endDate && (
                      <span className="text-[11px] text-gray-500 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-gray-400" />
                        <span>s/d {banner.endDate}</span>
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-[#1A1A1A]">
                    {banner.title}
                  </h3>
                  <p className="text-xs text-gray-500 line-clamp-2 max-w-xl">
                    {banner.subtitle}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 w-full md:w-auto justify-end border-t md:border-t-0 pt-3 md:pt-0 border-gray-100">
                <button
                  onClick={() => banner.imageUrl && setLightboxImage({ url: banner.imageUrl, title: banner.title })}
                  disabled={!banner.imageUrl}
                  className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Lihat Pratinjau Asli"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>

                <button
                  onClick={() => handleToggleArchive(banner)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    banner.isArchived || banner.isActive === false
                      ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                  title={banner.isArchived || banner.isActive === false ? 'Tayangkan banner' : 'Arsipkan banner'}
                >
                  {banner.isArchived || banner.isActive === false
                    ? <><Eye className="w-4 h-4" /><span>Tayang</span></>
                    : <><Archive className="w-4 h-4" /><span>Arsip</span></>}
                </button>

                <button
                  onClick={() => handleOpenEdit(banner)}
                  className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-[#A67C52] hover:text-white text-gray-700 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  onClick={() => setDeleteConfirm({ isOpen: true, id: banner.id, title: banner.title })}
                  className="p-1.5 rounded-xl bg-gray-100 hover:bg-rose-50 text-gray-500 hover:text-rose-600 transition-colors cursor-pointer"
                  title="Hapus Poster"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* =========================================================================
         MODAL: FORM UPLOAD & EDIT POSTER PROMO (Disesuaikan untuk Format Flyer Tegak)
         ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[94vh] overflow-y-auto shadow-2xl border border-gray-200">
            <div className="p-5 sm:p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white z-20">
              <div>
                <span className="text-[10px] font-bold text-[#A67C52] uppercase tracking-wider">
                  {modalMode === 'create' ? 'Upload Poster Flyer Baru' : 'Edit Poster Promo'}
                </span>
                <h3 className="font-bold text-lg text-[#1A1A1A]">
                  {modalMode === 'create' ? 'Tambah Poster Promo Umroh' : `Edit: ${formData.title}`}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleSaveBanner} className="p-5 sm:p-6 space-y-4">
              {formError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{formError}</p>}
              
              {/* Format Ukuran Poster Selector */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Format Ukuran Poster Promo *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, aspectRatio: 'portrait', posterSizeFormat: 'flyer-vertical' })}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                      formData.aspectRatio === 'portrait'
                        ? 'border-[#A67C52] bg-[#A67C52]/10 ring-2 ring-[#A67C52]/20'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <Smartphone className={`w-5 h-5 mt-0.5 flex-shrink-0 ${formData.aspectRatio === 'portrait' ? 'text-[#A67C52]' : 'text-gray-400'}`} />
                    <div>
                      <p className={`text-xs font-bold ${formData.aspectRatio === 'portrait' ? 'text-[#A67C52]' : 'text-gray-800'}`}>
                        Poster Flyer Tegak (4:5 / 3:4)
                      </p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        Format brosur umroh vertikal (seperti Gambar 4). Detail tanggal, harga, &amp; hotel terlihat utuh.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, aspectRatio: 'landscape', posterSizeFormat: 'banner-horizontal' })}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                      formData.aspectRatio === 'landscape'
                        ? 'border-[#A67C52] bg-[#A67C52]/10 ring-2 ring-[#A67C52]/20'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <Monitor className={`w-5 h-5 mt-0.5 flex-shrink-0 ${formData.aspectRatio === 'landscape' ? 'text-[#A67C52]' : 'text-gray-400'}`} />
                    <div>
                      <p className={`text-xs font-bold ${formData.aspectRatio === 'landscape' ? 'text-[#A67C52]' : 'text-gray-800'}`}>
                        Spanduk Lebar (16:9)
                      </p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        Format horizontal memanjang untuk tampilan banner layar lebar desktop.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Upload Foto Poster Sesuai Ukuran */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Foto / File Brosur Poster Promo *
                  </label>
                  <span className="text-[11px] text-[#A67C52] font-semibold">
                    {formData.aspectRatio === 'portrait' ? 'Rasio Tegak 4:5 / 3:4' : 'Rasio Lebar 16:9'}
                  </span>
                </div>
                
                <div className="p-4 rounded-2xl border border-dashed border-gray-300 bg-gray-50 flex flex-col sm:flex-row items-center gap-4">
                  {/* Visual Box Container matching actual poster ratio */}
                  <div className={`rounded-2xl bg-neutral-900 overflow-hidden flex-shrink-0 relative border-2 border-gray-300 shadow-inner flex items-center justify-center ${
                    formData.aspectRatio === 'portrait'
                      ? 'w-36 h-48 sm:w-44 sm:h-56'
                      : 'w-48 h-28 sm:w-56 sm:h-32'
                  }`}>
                    {uploadPreview ? (
                      <img
                        src={uploadPreview}
                        alt="Preview Poster"
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 p-2 text-center">
                        <ImageIcon className="w-6 h-6 mb-1" />
                        <span className="text-[10px]">Belum Ada Gambar</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 text-center sm:text-left flex-1 w-full">
                    <button
                      type="button"
                      disabled={isCompressing || isSaving}
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2.5 rounded-xl bg-[#A67C52] hover:bg-[#8E653E] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer shadow-sm mx-auto sm:mx-0"
                    >
                      {isCompressing ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Mengompres Flyer Tajam...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Pilih Foto Poster dari HP / Laptop</span>
                        </>
                      )}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <p className="text-[11px] text-gray-500 leading-relaxed">
                      * Mendukung poster resolusi tinggi (1080x1350 px atau 1080x1440 px). Dikompresi otomatis tanpa memotong sisi foto sehingga rincian harga &amp; fasilitas tetap terbaca jelas di HP jamaah.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Atau Masukkan URL Gambar Sendiri
                  </label>
                  <input
                    type="text"
                    placeholder="https://.../poster-promo.jpg"
                    value={formData.imageUrl}
                    onChange={(e) => {
                      const imageUrl = e.target.value;
                      setFormData(prev => ({ ...prev, imageUrl }));
                      setUploadPreview(imageUrl);
                    }}
                    className="w-full bg-[#F9F9F9] border border-gray-200 focus:border-[#A67C52] rounded-xl px-4 py-2.5 text-xs text-[#1A1A1A] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Judul Promo / Headline *
                </label>
                <input
                  type="text"
                  placeholder="Contoh: PROMO UMROH AWAL RAMADHAN 1448 H / 2027"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  className="w-full bg-[#F9F9F9] border border-gray-200 focus:border-[#A67C52] rounded-xl px-4 py-2.5 text-xs text-[#1A1A1A] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Rincian Penawaran &amp; Keterangan Brosur *
                </label>
                <textarea
                  rows={2}
                  placeholder="Contoh: Dapatkan Diskon Rp 1.500.000 + Free Upgrade Kereta Cepat Haramain untuk 15 Pendaftar Pertama."
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  required
                  className="w-full bg-[#F9F9F9] border border-gray-200 focus:border-[#A67C52] rounded-xl p-3 text-xs text-[#1A1A1A] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Tanggal Mulai Promo
                  </label>
                  <input
                    type="date"
                    value={formData.startDate || ''}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full bg-[#F9F9F9] border border-gray-200 focus:border-[#A67C52] rounded-xl px-3 py-2.5 text-xs text-[#1A1A1A] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Berlaku Sampai Tanggal
                  </label>
                  <input
                    type="date"
                    value={formData.endDate || ''}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full bg-[#F9F9F9] border border-gray-200 focus:border-[#A67C52] rounded-xl px-3 py-2.5 text-xs text-[#1A1A1A] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Label Badge Promo
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: HOT PROMO, FLASH SALE"
                    value={formData.badgeText}
                    onChange={(e) => setFormData({ ...formData, badgeText: e.target.value })}
                    className="w-full bg-[#F9F9F9] border border-gray-200 focus:border-[#A67C52] rounded-xl px-3 py-2.5 text-xs text-[#1A1A1A] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Teks Tombol CTA
                  </label>
                  <input
                    type="text"
                    value={formData.ctaText || ''}
                    onChange={(e) => setFormData({ ...formData, ctaText: e.target.value })}
                    className="w-full bg-[#F9F9F9] border border-gray-200 focus:border-[#A67C52] rounded-xl px-3 py-2.5 text-xs text-[#1A1A1A] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Tautan Tujuan Tombol
                </label>
                <input
                  type="url"
                  value={formData.targetLink || ''}
                  onChange={(e) => setFormData({ ...formData, targetLink: e.target.value })}
                  className="w-full bg-[#F9F9F9] border border-gray-200 focus:border-[#A67C52] rounded-xl px-3 py-2.5 text-xs text-[#1A1A1A] outline-none"
                />
              </div>

              <fieldset className="rounded-2xl border border-gray-200 bg-white p-4">
                <legend className="px-1 text-xs font-bold text-gray-700">Status Banner</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer ${!formData.isArchived ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-gray-200 text-gray-600'}`}>
                    <input
                      type="radio"
                      name="bannerVisibility"
                      checked={!formData.isArchived}
                      onChange={() => setFormData({ ...formData, isActive: true, isArchived: false })}
                      className="accent-emerald-700"
                    />
                    <Eye className="w-4 h-4" />
                    <span>Tayang Aktif</span>
                  </label>
                  <label className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer ${formData.isArchived ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-gray-200 text-gray-600'}`}>
                    <input
                      type="radio"
                      name="bannerVisibility"
                      checked={Boolean(formData.isArchived)}
                      onChange={() => setFormData({ ...formData, isActive: false, isArchived: true, archivedAt: new Date().toISOString() })}
                      className="accent-amber-700"
                    />
                    <Archive className="w-4 h-4" />
                    <span>Arsipkan</span>
                  </label>
                </div>
              </fieldset>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isCompressing}
                  className="px-6 py-2.5 rounded-xl bg-[#A67C52] hover:bg-[#8E653E] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer flex items-center gap-2"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Menyimpan ke Database...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      <span>{modalMode === 'create' ? 'Simpan Poster' : 'Simpan Perubahan'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Modal (Perbesar Poster Asli) */}
      {lightboxImage && (
        <div 
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="max-w-xl w-full bg-neutral-900 rounded-3xl p-3 border border-neutral-700 space-y-3 relative shadow-2xl"
          >
            <div className="flex items-center justify-between px-2 pt-1">
              <span className="text-xs font-bold text-white truncate max-w-[80%]">
                {lightboxImage.title}
              </span>
              <button
                onClick={() => setLightboxImage(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="w-full max-h-[80vh] flex items-center justify-center overflow-hidden rounded-2xl bg-black">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                className="max-w-full max-h-[78vh] object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <p className="text-center text-[11px] text-gray-400">
              Pratinjau poster flyer resolusi penuh. Klik di luar gambar untuk menutup.
            </p>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteConfirm.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-200 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#1A1A1A]">Hapus Poster Promo?</h3>
              <p className="text-xs text-gray-500 mt-1">
                Apakah Anda yakin ingin menghapus poster promo <strong className="text-gray-800">"{deleteConfirm.title}"</strong>?
              </p>
            </div>
            {deleteError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-left text-xs text-rose-700">{deleteError}</p>}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirm({ isOpen: false, id: '', title: '' })}
                className="px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleDeleteBanner}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:cursor-not-allowed"
              >
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
