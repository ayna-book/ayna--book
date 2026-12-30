
{
  "project": {
    "name": "AYNA BOOK",
    "short_name": "AYNA",
    "version": "1.0.0",
    "project_type": "Global AI Social Networking Platform",
    "description": "Advanced AI-powered global social media ecosystem",
    "language": "bn",
    "default_theme": "futuristic_dark",
    "target_platforms": [
      "Android",
      "iOS",
      "Web",
      "Tablet",
      "Desktop",
      "PWA"
    ]
  },

  "design_lock": {
    "enabled": true,
    "user_design_priority": "highest",
    "allow_automatic_redesign": false,
    "preserve_original_layout": true,
    "preserve_original_colors": true,
    "preserve_original_dimensions": true,
    "header": {
      "position": "top",
      "width": "100%",
      "height": "responsive",
      "left": {
        "menu": {
          "icon": "hamburger",
          "position": "far_left"
        },
        "brand": {
          "name": "AYNA BOOK",
          "position": "immediately_after_menu",
          "alignment": "left",
          "color": "#FFFFFF",
          "font_weight": 900,
          "style": "raised_3d",
          "text_shadow": true,
          "centered": false
        }
      },
      "right": {
        "three_dot_menu": true,
        "profile_shortcut": true,
        "online_indicator": {
          "enabled": true,
          "color": "#00FF66",
          "glow": true,
          "reflect_real_presence": true
        }
      },
      "shared_across_all_pages": true,
      "gold_border": false
    },
    "buttons": {
      "shape": "square_rounded",
      "target_width": "60px",
      "target_height": "60px",
      "color": "premium_gold",
      "hover_effect": true,
      "press_effect": true,
      "accessible_labels": true,
      "responsive": true
    },
    "navigation": {
      "page_count": 8,
      "fast_swipe": true,
      "touch_navigation": true,
      "keyboard_navigation": true,
      "consistent_header": true
    }
  },

  "pages": [
    {
      "id": 1,
      "name": "home",
      "title": "Home Feed",
      "features": [
        "global_feed",
        "text_posts",
        "image_posts",
        "video_posts",
        "audio_posts",
        "stories",
        "short_videos",
        "like",
        "unlike",
        "reaction",
        "comment",
        "reply",
        "share",
        "repost",
        "save",
        "edit_post",
        "delete_post",
        "privacy",
        "trending",
        "infinite_scroll",
        "ai_recommendations",
        "content_reporting"
      ]
    },
    {
      "id": 2,
      "name": "profile",
      "title": "User Profile",
      "features": [
        "profile_photo",
        "cover_photo",
        "username",
        "biography",
        "location",
        "website",
        "followers",
        "following",
        "friends",
        "user_posts",
        "saved_content",
        "profile_editing",
        "profile_privacy",
        "verification_support",
        "activity_history"
      ]
    },
    {
      "id": 3,
      "name": "friends",
      "title": "Friends and Community",
      "features": [
        "people_discovery",
        "friend_requests",
        "accept_requests",
        "reject_requests",
        "follow",
        "unfollow",
        "block",
        "unblock",
        "groups",
        "group_creation",
        "group_management",
        "member_management",
        "community_discussions",
        "ai_community_discovery"
      ]
    },
    {
      "id": 4,
      "name": "chat",
      "title": "Chat and Communication",
      "features": [
        "private_messages",
        "group_messages",
        "text_messages",
        "image_messages",
        "audio_messages",
        "video_messages",
        "voice_messages",
        "delivery_status",
        "read_receipts",
        "typing_indicator",
        "online_presence",
        "message_search",
        "message_deletion",
        "websocket",
        "webrtc_calls",
        "end_to_end_encryption"
      ]
    },
    {
      "id": 5,
      "name": "media",
      "title": "Media and Entertainment",
      "features": [
        "photo_gallery",
        "video_gallery",
        "audio_library",
        "short_video",
        "video_player",
        "audio_player",
        "creator_uploads",
        "media_search",
        "media_categories",
        "media_privacy",
        "content_reporting",
        "cdn_delivery",
        "media_compression",
        "streaming"
      ]
    },
    {
      "id": 6,
      "name": "explore",
      "title": "Explore and Discover",
      "features": [
        "global_search",
        "people_search",
        "trending_topics",
        "trending_hashtags",
        "popular_posts",
        "video_discovery",
        "audio_discovery",
        "news_discovery",
        "ai_recommendations",
        "language_filters",
        "country_filters",
        "search_history"
      ]
    },
    {
      "id": 7,
      "name": "marketplace",
      "title": "Global Marketplace",
      "features": [
        "product_listings",
        "product_images",
        "seller_profiles",
        "product_categories",
        "product_search",
        "product_details",
        "price_information",
        "buyer_seller_chat",
        "wishlist",
        "shopping_cart",
        "order_management",
        "payment_provider",
        "seller_dashboard",
        "fraud_detection",
        "dispute_management"
      ]
    },
    {
      "id": 8,
      "name": "services",
      "title": "Agriculture, Radio, TV and AI Services",
      "features": [
        "agriculture_knowledge",
        "crop_information",
        "weather_api",
        "farming_advice",
        "agriculture_marketplace",
        "internet_radio",
        "internet_tv",
        "authorized_live_streams",
        "ai_assistant",
        "translation",
        "education",
        "digital_services",
        "smart_settings",
        "future_technology_centre"
      ]
    }
  ],

  "smart_menus": {
    "three_dot_menu": true,
    "post_controls": [
      "edit",
      "delete",
      "repost",
      "copy_text",
      "copy_link",
      "save",
      "change_audience",
      "toggle_comments",
      "report",
      "hide",
      "post_settings"
    ],
    "profile_settings": [
      "edit_profile",
      "privacy",
      "visibility",
      "followers",
      "blocked_users",
      "account_security",
      "login_sessions",
      "notifications"
    ],
    "app_settings": [
      "appearance",
      "language",
      "accessibility",
      "data_usage",
      "media_autoplay",
      "privacy",
      "security",
      "ai_preferences",
      "notifications",
      "account_management",
      "help"
    ]
  },

  "ai_technology": {
    "enabled_modules": [
      "artificial_intelligence",
      "generative_ai",
      "agentic_ai",
      "multimodal_ai",
      "machine_learning",
      "deep_learning",
      "natural_language_processing",
      "computer_vision",
      "speech_recognition",
      "ai_translation",
      "ai_content_moderation",
      "predictive_ai",
      "explainable_ai",
      "federated_learning",
      "personal_ai_assistant",
      "autonomous_ai_agents",
      "multi_agent_systems",
      "domain_specific_ai",
      "physical_ai",
      "ai_security"
    ],
    "features": [
      "smart_search",
      "content_recommendation",
      "language_translation",
      "writing_assistant",
      "image_understanding",
      "speech_to_text",
      "spam_detection",
      "fake_account_detection",
      "harmful_content_detection",
      "personalized_discovery",
      "ai_customer_support",
      "ai_fraud_detection"
    ],
    "security": {
      "authenticated_api": true,
      "user_consent": true,
      "rate_limiting": true,
      "secret_keys_in_frontend": false,
      "moderation": true
    }
  },

  "platform_technology": {
    "firebase_authentication": true,
    "firebase_realtime_database": true,
    "cloud_firestore": true,
    "firebase_storage": true,
    "cloudinary": true,
    "cloudflare_workers": true,
    "edge_computing": true,
    "cdn": true,
    "websocket": true,
    "webrtc": true,
    "sfu": true,
    "pwa": true,
    "push_notifications": true,
    "rest_api": true,
    "graphql": "optional",
    "microservices": "when_required",
    "event_driven_architecture": true,
    "recommendation_engine": true,
    "search_engine": true,
    "live_streaming": "provider_required",
    "digital_analytics": true
  },

  "security_technology": {
    "zero_trust": true,
    "end_to_end_encryption": "implementation_required",
    "post_quantum_cryptography": "migration_ready",
    "passkeys_webauthn": true,
    "multi_factor_authentication": true,
    "biometric_authentication": "supported_device_required",
    "hardware_security_module": "provider_required",
    "confidential_computing": "provider_required",
    "homomorphic_encryption": "research_ready",
    "blockchain": "optional",
    "decentralized_identity": "future_ready",
    "privacy_preserving_analytics": true,
    "ai_fraud_detection": true,
    "automated_threat_detection": true,
    "secure_software_supply_chain": true,
    "https_required": true,
    "firebase_security_rules": true,
    "server_side_authorization": true,
    "verified_firebase_tokens": true,
    "input_validation": true,
    "output_encoding": true,
    "rate_limiting": true,
    "xss_protection": true,
    "csrf_protection": true,
    "audit_logs": true,
    "secure_upload_validation": true,
    "data_export": true,
    "account_deletion": true
  },

  "future_technology_roadmap": {
    "planning_horizon_years": 50,
    "target_year": 2076,
    "technologies": [
      "quantum_computing",
      "quantum_networking",
      "quantum_communication",
      "quantum_ai",
      "6g",
      "7g",
      "satellite_internet",
      "spatial_computing",
      "augmented_reality",
      "virtual_reality",
      "mixed_reality",
      "brain_computer_interface",
      "digital_twin",
      "advanced_robotics",
      "autonomous_systems",
      "neuromorphic_computing",
      "photonic_computing",
      "ambient_intelligence",
      "human_ai_collaboration",
      "self_healing_software",
      "next_generation_distributed_computing",
      "integrated_sensing_communication",
      "ai_native_networks",
      "advanced_multi_agent_ecosystems"
    ],
    "technology_status": [
      "currently_deployable",
      "external_provider_required",
      "experimental",
      "research_stage",
      "future_roadmap"
    ],
    "enable_unavailable_technology": false,
    "automatic_future_adoption": false,
    "modular_integration_ready": true
  },

  "database": {
    "provider": "Firebase",
    "collections": [
      "users",
      "profiles",
      "posts",
      "comments",
      "reactions",
      "likes",
      "shares",
      "reposts",
      "saved_posts",
      "friendships",
      "followers",
      "messages",
      "conversations",
      "groups",
      "group_members",
      "media",
      "notifications",
      "marketplace_products",
      "orders",
      "reports",
      "blocked_users",
      "user_settings",
      "audit_logs"
    ],
    "server_timestamps": true,
    "pagination": true,
    "transaction_safe_operations": true,
    "database_indexes": true,
    "security_rules": true
  },

  "authentication": {
    "registration": true,
    "login": true,
    "logout": true,
    "email_verification": true,
    "password_reset": true,
    "profile_creation": true,
    "session_management": true,
    "account_deletion": true,
    "user_specific_access": true,
    "languages": [
      "bn",
      "en"
    ]
  },

  "media_upload": {
    "enabled": true,
    "formats": [
      "jpg",
      "jpeg",
      "png",
      "webp",
      "mp4",
      "webm",
      "mp3",
      "wav",
      "supported_audio"
    ],
    "client_validation": true,
    "server_validation": true,
    "upload_progress": true,
    "secure_upload": true,
    "private_api_keys_in_frontend": false,
    "media_privacy": true
  },

  "internationalization": {
    "default_language": "bn",
    "supported_languages": [
      "bn",
      "en",
      "ar",
      "hi",
      "ur"
    ],
    "translation_framework": true,
    "rtl_support": true
  },

  "performance": {
    "mobile_first": true,
    "lazy_loading": true,
    "image_optimization": true,
    "media_optimization": true,
    "efficient_database_queries": true,
    "pagination": true,
    "caching": true,
    "offline_pwa": true,
    "error_handling": true,
    "fast_navigation": true,
    "performance_monitoring": true,
    "accessibility": true
  },

  "testing": {
    "syntax_testing": true,
    "unit_testing": true,
    "integration_testing": true,
    "browser_testing": true,
    "mobile_testing": true,
    "security_testing": true,
    "upload_testing": true,
    "database_testing": true,
    "offline_testing": true,
    "report_only_verified_results": true
  },

  "deployment": {
    "firebase": true,
    "cloudflare_pages": true,
    "cloudflare_workers": true,
    "https": true,
    "custom_domain": "optional",
    "cloudinary": true,
    "ai_api": "secure_server_side",
    "environment_variables": true,
    "free_tier_first": true,
    "billing_disclosure": true
  },

  "development_rules": {
    "preserve_user_design": true,
    "complete_source_code": true,
    "modular_javascript": true,
    "matching_imports": true,
    "matching_html_ids": true,
    "working_buttons_only": true,
    "real_backend_integration": true,
    "security_first": true,
    "no_fake_functionality": true,
    "no_unverified_success_claims": true,
    "document_all_features": true
  }
}
