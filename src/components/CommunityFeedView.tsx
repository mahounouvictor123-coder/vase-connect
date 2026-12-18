import React, { useState } from 'react';
import {
  Heart,
  MessageSquare,
  Sparkles,
  Send,
  CheckCircle2,
  X,
  ArrowLeft,
  UserCheck,
  MapPin,
  MessageCircle,
  ExternalLink,
  Share2,
  Clock,
  Award,
} from 'lucide-react';
import { CommunityPost, UserProfile } from '../types';
import { PhotoUploader } from './common/PhotoUploader';
import { formatRelativeTime } from '../utils/dateUtils';

interface CommunityFeedViewProps {
  posts: CommunityPost[];
  members?: UserProfile[];
  currentUser: UserProfile | null;
  onAddPost: (post: CommunityPost) => void;
  onLikePost: (postId: string) => void;
  onAddComment?: (
    postId: string,
    comment: {
      id: string;
      authorName: string;
      authorPhoto: string;
      content: string;
      createdAt: string;
    }
  ) => void;
  onSelectMember?: (member: UserProfile) => void;
  onOpenMemberChat?: (member: UserProfile) => void;
  onOpenAuth: () => void;
  onOpenProfessionalProfile?: () => void;
  onOpenAssistantWithPrompt: (prompt: string) => void;
  onBackToHome?: () => void;
}

export const CommunityFeedView: React.FC<CommunityFeedViewProps> = ({
  posts,
  members = [],
  currentUser,
  onAddPost,
  onLikePost,
  onAddComment,
  onSelectMember,
  onOpenMemberChat,
  onOpenAuth,
  onOpenProfessionalProfile,
  onOpenAssistantWithPrompt,
  onBackToHome,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<
    'TEMOIGNAGE' | 'ANNONCE' | 'ENTRAIDE' | 'EVENEMENT' | 'INSPIRATION'
  >('TEMOIGNAGE');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);

  const filteredPosts = posts.filter((p) => {
    if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
    return true;
  });

  const profilePostsCount = posts.filter((p) => p.category === 'PROFIL').length;

  const findMemberForPost = (post: CommunityPost): UserProfile => {
    const existing = members.find((m) => m.id === post.authorId);
    if (existing) return existing;
    const parts = (post.authorName || 'Membre Vases').trim().split(/\s+/);
    const firstName = parts[0] || 'Membre';
    const lastName = parts.slice(1).join(' ') || '';
    return {
      id: post.authorId || post.id,
      phone: post.authorPhone || '',
      whatsappNumber: post.authorWhatsapp || post.authorPhone || '',
      phonePublic: Boolean(post.phonePublic),
      addressPublic: true,
      proInfoPublic: true,
      firstName,
      lastName,
      photoUrl: post.imageUrl || post.authorPhoto,
      profession: post.authorProfession || 'Membre Vases d’Honneur',
      bio: post.authorBio || post.content,
      city: post.authorCity || 'Cotonou',
      country: 'Bénin',
      skills: post.authorSkills && post.authorSkills.length > 0 ? post.authorSkills : [post.authorProfession].filter(Boolean),
      activities: [post.authorDepartment].filter(Boolean),
      departmentId: 'general',
      departmentName: post.authorDepartment || 'Communauté Vases d’Honneur',
      availableForOpportunities: true,
      availableForMissions: true,
      status: 'DISPONIBLE',
      role: 'MEMBRE',
      tribeId: post.authorTribe as any,
      completionScore: 90,
      createdAt: post.createdAt,
    };
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    const labelMap: Record<string, string> = {
      TEMOIGNAGE: 'Témoignage',
      ANNONCE: 'Annonce',
      ENTRAIDE: 'Entraide',
      EVENEMENT: 'Événement',
      INSPIRATION: 'Inspiration',
    };

    const post: CommunityPost = {
      id: 'post-' + Date.now(),
      authorId: currentUser.id,
      authorName: `${currentUser.firstName} ${currentUser.lastName}`,
      authorProfession: currentUser.profession,
      authorPhoto: currentUser.photoUrl,
      authorDepartment: currentUser.departmentName,
      authorCity: currentUser.city,
      authorWhatsapp: currentUser.phonePublic ? (currentUser.whatsappNumber || currentUser.phone) : undefined,
      phonePublic: currentUser.phonePublic,
      category: newCategory,
      categoryLabel: labelMap[newCategory] || 'Publication',
      content: newContent,
      imageUrl: newImageUrl || undefined,
      likesCount: 1,
      likedByCurrentUser: true,
      comments: [],
      createdAt: new Date().toISOString(),
    };

    onAddPost(post);
    setShowCreateModal(false);
    setNewContent('');
    setNewImageUrl('');
  };

  const handleSubmitComment = (postId: string) => {
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    const newComment = {
      id: 'c-' + Date.now(),
      authorName: `${currentUser.firstName} ${currentUser.lastName}`,
      authorPhoto: currentUser.photoUrl,
      content: text,
      createdAt: new Date().toISOString(),
    };
    if (onAddComment) {
      onAddComment(postId, newComment);
    }
    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
  };

  const handleWhatsApp = (phone?: string, name?: string) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(`Bonjour ${name || ''}, j'ai vu votre profil publié sur Vases Connect !`);
    window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank');
  };

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-6 pb-24 space-y-5">
      {onBackToHome && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-[#0A3D36] text-xs font-bold transition-all border border-slate-200 shadow-2xs active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#C59A27]" />
            <span>Retour Accueil</span>
          </button>
          <span className="text-xs font-semibold text-slate-500">
            Réseau Social Vases Connect • {posts.length} publications
          </span>
        </div>
      )}

      {/* Banner / Post box trigger */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center gap-3">
          {currentUser ? (
            <img
              src={currentUser.photoUrl}
              alt={`${currentUser.firstName} ${currentUser.lastName}`}
              className="w-11 h-11 rounded-2xl object-cover border-2 border-[#C59A27] shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-[#0A3D36] text-white flex items-center justify-center font-bold text-xs shrink-0">
              VH
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (!currentUser) onOpenAuth();
              else setShowCreateModal(true);
            }}
            className="flex-1 min-h-[44px] text-left px-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs text-slate-600 transition-colors cursor-pointer"
          >
            Partager une photo, un témoignage, une annonce ou votre activité...
          </button>

          <button
            type="button"
            onClick={() => {
              if (!currentUser) onOpenAuth();
              else if (onOpenProfessionalProfile) onOpenProfessionalProfile();
              else setShowCreateModal(true);
            }}
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-2xl bg-gradient-to-r from-[#C59A27] to-[#E5B22F] hover:opacity-95 text-slate-950 text-xs font-black shadow-xs shrink-0 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Publier mon profil</span>
          </button>
        </div>

        <div className="sm:hidden">
          <button
            type="button"
            onClick={() => {
              if (!currentUser) onOpenAuth();
              else if (onOpenProfessionalProfile) onOpenProfessionalProfile();
              else setShowCreateModal(true);
            }}
            className="w-full min-h-[44px] flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-[#C59A27] to-[#E5B22F] text-slate-950 text-xs font-black shadow-xs cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Publier mon profil et ma photo sur le mur</span>
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-600 gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              { id: 'ALL', label: 'Tout le fil' },
              { id: 'PROFIL', label: `Profils publiés (${profilePostsCount})` },
              { id: 'TEMOIGNAGE', label: 'Témoignages' },
              { id: 'ANNONCE', label: 'Annonces' },
              { id: 'ENTRAIDE', label: 'Entraide' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[#0A3D36] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onOpenAssistantWithPrompt("Montre-moi les dernières actualités de la communauté")}
            className="hidden sm:flex items-center gap-1 text-[#0A3D36] font-bold text-xs hover:underline shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C59A27]" />
            <span>Synthèse IA</span>
          </button>
        </div>
      </div>

      {/* Posts List */}
      <div className="space-y-4">
        {filteredPosts.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 space-y-2">
            <p className="text-sm font-bold text-slate-700">Aucune publication dans cette catégorie pour le moment.</p>
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className="text-xs font-bold text-[#0A3D36] underline cursor-pointer"
            >
              Afficher tout le fil social
            </button>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const isProfilePost = post.category === 'PROFIL';
            const displayPhoto = post.imageUrl || (isProfilePost ? post.authorPhoto : undefined);
            const memberObj = findMemberForPost(post);

            return (
              <article
                key={post.id}
                className={`bg-white rounded-3xl p-4 sm:p-5 border shadow-xs space-y-3 transition-all ${
                  isProfilePost ? 'border-[#C59A27]/50 ring-1 ring-[#C59A27]/15' : 'border-slate-200'
                }`}
              >
                {/* Author info */}
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMember?.(memberObj)}
                    className="flex items-center gap-3 text-left group cursor-pointer min-w-0"
                  >
                    <img
                      src={post.authorPhoto}
                      alt={post.authorName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-2xl object-cover border-2 border-[#C59A27] shrink-0 group-hover:scale-105 transition-transform"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-black text-sm text-slate-900 truncate group-hover:text-[#0A3D36]">
                          {post.authorName}
                        </h4>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      </div>
                      <p className="text-[11px] font-semibold text-[#0A3D36] truncate">
                        {post.authorProfession} • {post.authorDepartment}
                      </p>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          {formatRelativeTime(post.createdAt)}
                        </span>
                        {post.authorCity && (
                          <span className="flex items-center gap-0.5">
                            <MapPin className="w-2.5 h-2.5" />
                            {post.authorCity}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <span
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 flex items-center gap-1 ${
                      isProfilePost
                        ? 'bg-[#0A3D36] text-[#E5B22F] border border-[#C59A27]/50'
                        : post.category === 'TEMOIGNAGE'
                        ? 'bg-amber-100 text-amber-900 border border-amber-200'
                        : post.category === 'ANNONCE'
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                        : 'bg-blue-100 text-blue-900 border border-blue-200'
                    }`}
                  >
                    {isProfilePost && <UserCheck className="w-3 h-3" />}
                    <span>{post.categoryLabel}</span>
                  </span>
                </div>

                {/* Content text */}
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {post.content}
                </p>

                {/* Skills pills on Profile Posts */}
                {isProfilePost && post.authorSkills && post.authorSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {post.authorSkills.slice(0, 5).map((sk, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-[#0A3D36] border border-emerald-200 text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Award className="w-3 h-3 text-[#C59A27]" />
                        <span>{sk}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Showcase Photo / Media */}
                {displayPhoto && (
                  <div
                    onClick={() => setLightboxImageUrl(displayPhoto)}
                    className="relative overflow-hidden rounded-2xl border border-slate-100 bg-slate-100 cursor-zoom-in group"
                  >
                    <img
                      src={displayPhoto}
                      alt={post.authorName}
                      referrerPolicy="no-referrer"
                      className={`w-full object-cover group-hover:scale-[1.01] transition-transform duration-300 ${
                        isProfilePost ? 'max-h-[420px] object-top' : 'max-h-80'
                      }`}
                    />
                    {isProfilePost && (
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                        <div className="px-3 py-1.5 rounded-xl bg-black/65 backdrop-blur-xs text-white text-[11px] font-bold">
                          {post.authorName} • {post.authorProfession}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Direct profile & contact bar for Profile Posts */}
                {isProfilePost && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {onSelectMember && (
                      <button
                        type="button"
                        onClick={() => onSelectMember(memberObj)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A3D36] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Voir la fiche complète</span>
                      </button>
                    )}
                    {(onOpenMemberChat || onSelectMember) && (
                      <button
                        type="button"
                        onClick={() => (onOpenMemberChat ? onOpenMemberChat(memberObj) : onSelectMember?.(memberObj))}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0A3D36] hover:bg-[#135E54] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#E5B22F]" />
                        <span>Écrire dans le chat</span>
                      </button>
                    )}
                    {post.phonePublic && post.authorWhatsapp && (
                      <button
                        type="button"
                        onClick={() => handleWhatsApp(post.authorWhatsapp, post.authorName)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Contacter sur WhatsApp</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Likes & Comments Toolbar */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-600 gap-2">
                  <button
                    type="button"
                    onClick={() => onLikePost(post.id)}
                    className={`min-h-[44px] flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
                      post.likedByCurrentUser
                        ? 'text-[#A31D24] font-bold bg-rose-50'
                        : 'hover:bg-slate-100'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${post.likedByCurrentUser ? 'fill-current text-[#A31D24]' : ''}`}
                    />
                    <span>{post.likesCount} J'aime</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveCommentPostId(activeCommentPostId === post.id ? null : post.id)
                    }
                    className="min-h-[44px] flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 text-slate-500" />
                    <span>{post.comments.length} Commentaire{post.comments.length > 1 ? 's' : ''}</span>
                  </button>
                </div>

                {/* Comments Expanded */}
                {activeCommentPostId === post.id && (
                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    {post.comments.length > 0 && (
                      <div className="space-y-2">
                        {post.comments.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-start gap-2.5 text-xs bg-slate-50 p-2.5 rounded-2xl"
                          >
                            <img
                              src={c.authorPhoto}
                              alt={c.authorName}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-900">{c.authorName}</span>
                                <span className="text-[10px] text-slate-400">
                                  {formatRelativeTime(c.createdAt)}
                                </span>
                              </div>
                              <p className="text-slate-700 mt-0.5">{c.content}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add comment input */}
                    {currentUser ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={commentInputs[post.id] || ''}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSubmitComment(post.id);
                            }
                          }}
                          placeholder="Écrire un commentaire d'encouragement..."
                          className="flex-1 min-h-[42px] px-3 py-1.5 text-xs bg-slate-50 rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#0A3D36]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitComment(post.id)}
                          className="min-h-[42px] min-w-[42px] flex items-center justify-center p-2 rounded-xl bg-[#0A3D36] text-white hover:bg-[#0D473E] cursor-pointer"
                          aria-label="Envoyer le commentaire"
                        >
                          <Send className="w-4 h-4 text-[#C59A27]" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenAuth}
                        className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0A3D36] cursor-pointer"
                      >
                        Se connecter pour laisser un commentaire
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Create Post Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-100 text-slate-800 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-[#0A3D36]">Créer une publication sociale</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-3.5 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Catégorie de la publication
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden"
                >
                  <option value="TEMOIGNAGE">Témoignage de Grâce</option>
                  <option value="ANNONCE">Annonce officielle / Projet</option>
                  <option value="ENTRAIDE">Demande d'Entraide & Recherche</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Votre message</label>
                <textarea
                  rows={4}
                  required
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Racontez un témoignage, présentez votre activité ou partagez une photo avec la famille Vases d'Honneur..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:outline-hidden focus:border-[#0A3D36]"
                />
              </div>

              <PhotoUploader
                photoUrl={newImageUrl}
                onChange={setNewImageUrl}
                label="Photo d'illustration (optionnelle)"
                helperText="Ajoutez une photo depuis votre téléphone ou ordinateur"
              />

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0A3D36] hover:bg-[#0D473E] text-white font-bold shadow-xs cursor-pointer"
                >
                  Publier sur le mur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox photo preview */}
      {lightboxImageUrl && (
        <div
          onClick={() => setLightboxImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxImageUrl(null)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            aria-label="Fermer l'image"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImageUrl}
            alt="Aperçu agrandi"
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
