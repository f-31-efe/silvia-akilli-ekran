extends Control

var url_input: LineEdit
var key_input: LineEdit
var school_input: LineEdit
var email_input: LineEdit
var password_input: LineEdit
var error_label: Label
var config_box: VBoxContainer
var connect_button: Button
var sign_in_button: Button

func _ready() -> void:
    var center := CenterContainer.new()
    center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(center)
    var scroll := ScrollContainer.new()
    scroll.custom_minimum_size = Vector2(300, 10)
    scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
    center.add_child(scroll)
    var margin := MarginContainer.new()
    margin.add_theme_constant_override("margin_left", 22)
    margin.add_theme_constant_override("margin_right", 22)
    margin.add_theme_constant_override("margin_top", 22)
    margin.add_theme_constant_override("margin_bottom", 22)
    scroll.add_child(margin)
    var stack := VBoxContainer.new()
    stack.custom_minimum_size.x = 330
    stack.add_theme_constant_override("separation", 13)
    margin.add_child(stack)
    var title := ThemeFactory.make_label("Sılvıa Ekran", 29, ThemeFactory.TEXT, true)
    title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    stack.add_child(title)
    var subtitle := ThemeFactory.make_label("Güvenli Supabase bağlantısı ile yerel kontrol", 13, ThemeFactory.MUTED)
    subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    stack.add_child(subtitle)
    stack.add_child(_make_config_card())
    var auth_card := ThemeFactory.make_card()
    stack.add_child(auth_card)
    var auth := VBoxContainer.new()
    auth.add_theme_constant_override("separation", 11)
    auth_card.add_child(auth)
    auth.add_child(ThemeFactory.make_label("Yönetici girişi", 18, ThemeFactory.TEXT, true))
    email_input = ThemeFactory.make_input("E-posta")
    email_input.keyboard_type = LineEdit.KEYBOARD_TYPE_EMAIL_ADDRESS
    auth.add_child(email_input)
    password_input = ThemeFactory.make_input("Parola", true)
    auth.add_child(password_input)
    sign_in_button = Button.new()
    sign_in_button.text = "Giriş Yap"
    ThemeFactory.apply_button(sign_in_button, true)
    sign_in_button.pressed.connect(_sign_in)
    auth.add_child(sign_in_button)
    error_label = ThemeFactory.make_label("", 13, ThemeFactory.RED)
    error_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    auth.add_child(error_label)
    var note := ThemeFactory.make_label("Parola ve oturum anahtarı bu cihaza kaydedilmez.", 12, ThemeFactory.MUTED)
    note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    stack.add_child(note)
    _update_config_visibility()

func _make_config_card() -> Control:
    var card := ThemeFactory.make_card()
    config_box = VBoxContainer.new()
    config_box.add_theme_constant_override("separation", 9)
    card.add_child(config_box)
    config_box.add_child(ThemeFactory.make_label("İlk bağlantı ayarları", 16, ThemeFactory.TEXT, true))
    config_box.add_child(ThemeFactory.make_label("Supabase panelindeki Project URL, anon key ve okul kimliğini girin.", 12, ThemeFactory.MUTED))
    url_input = ThemeFactory.make_input("https://proje-id.supabase.co")
    key_input = ThemeFactory.make_input("Supabase anon key")
    school_input = ThemeFactory.make_input("Okul kimliği (school_id)")
    config_box.add_child(url_input)
    config_box.add_child(key_input)
    config_box.add_child(school_input)
    connect_button = Button.new()
    connect_button.text = "Bağlantı Bilgilerini Kaydet"
    ThemeFactory.apply_button(connect_button)
    connect_button.pressed.connect(_save_config)
    config_box.add_child(connect_button)
    return card

func _update_config_visibility() -> void:
    if AppStore.is_configured():
        config_box.visible = false
        url_input.text = AppStore.api_base_url
        school_input.text = AppStore.school_id
    else:
        config_box.visible = true

func _save_config() -> void:
    var result: Dictionary = AppStore.save_connection(url_input.text, key_input.text, school_input.text)
    if result.ok:
        error_label.text = "Bağlantı bilgileri kaydedildi. Şimdi giriş yapabilirsiniz."
        error_label.add_theme_color_override("font_color", ThemeFactory.GREEN)
        key_input.clear()
        _update_config_visibility()
    else:
        error_label.text = str(result.get("error", "Ayarlar kaydedilemedi."))
        error_label.add_theme_color_override("font_color", ThemeFactory.RED)

func _sign_in() -> void:
    if email_input.text.strip_edges().is_empty() or password_input.text.is_empty():
        error_label.text = "E-posta ve parola alanlarını doldurun."
        error_label.add_theme_color_override("font_color", ThemeFactory.RED)
        return
    sign_in_button.disabled = true
    sign_in_button.text = "Bağlanıyor…"
    error_label.text = ""
    var result: Dictionary = await AppStore.login(email_input.text, password_input.text)
    password_input.clear()
    sign_in_button.disabled = false
    sign_in_button.text = "Giriş Yap"
    if not result.ok:
        error_label.text = str(result.get("error", "Giriş başarısız oldu."))
        error_label.add_theme_color_override("font_color", ThemeFactory.RED)
