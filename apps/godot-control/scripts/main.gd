extends Control

const SPLASH := preload("res://scenes/SplashView.tscn")
const LOGIN := preload("res://scenes/LoginView.tscn")
const TABS := [
    {"name":"Özet", "scene":"res://scenes/DashboardView.tscn", "glyph":"◈"},
    {"name":"Oturumlar", "scene":"res://scenes/DevicesView.tscn", "glyph":"▣"},
    {"name":"Paneller", "scene":"res://scenes/PanelsView.tscn", "glyph":"▦"},
    {"name":"Sürümler", "scene":"res://scenes/ReleasesView.tscn", "glyph":"↗"},
    {"name":"Ayarlar", "scene":"res://scenes/SettingsView.tscn", "glyph":"⚙"},
]

var page_root: Control
var shell: Control
var content_host: Control
var nav_buttons: Array[Button] = []
var active_tab := 0
var toast_label: Label

func _ready() -> void:
    var background := ColorRect.new()
    background.color = ThemeFactory.BG
    background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(background)
    AppStore.auth_changed.connect(_on_auth_changed)
    AppStore.status_message.connect(_show_toast)
    var splash := SPLASH.instantiate()
    add_child(splash)
    splash.finished.connect(func():
        splash.queue_free()
        _route()
    )

func _route() -> void:
    _clear_page()
    if AppStore.access_token.is_empty():
        _show_login()
    else:
        _show_shell()

func _clear_page() -> void:
    if page_root and is_instance_valid(page_root):
        page_root.queue_free()
    page_root = null
    shell = null

func _show_login() -> void:
    page_root = LOGIN.instantiate()
    page_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(page_root)

func _show_shell() -> void:
    shell = Control.new()
    shell.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(shell)
    page_root = shell
    var safe := MarginContainer.new()
    safe.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    safe.add_theme_constant_override("margin_left", 10)
    safe.add_theme_constant_override("margin_right", 10)
    safe.add_theme_constant_override("margin_top", 12)
    safe.add_theme_constant_override("margin_bottom", 8)
    shell.add_child(safe)
    var layout := VBoxContainer.new()
    layout.add_theme_constant_override("separation", 12)
    safe.add_child(layout)
    layout.add_child(_build_topbar())
    content_host = Control.new()
    content_host.size_flags_vertical = Control.SIZE_EXPAND_FILL
    content_host.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    layout.add_child(content_host)
    layout.add_child(_build_navigation())
    _open_tab(active_tab)

func _build_topbar() -> Control:
    var row := HBoxContainer.new()
    row.custom_minimum_size.y = 57
    row.add_theme_constant_override("separation", 10)
    var logo := PanelContainer.new()
    var badge := StyleBoxFlat.new()
    badge.bg_color = Color("#221B11")
    badge.border_color = Color("#68410B")
    badge.set_border_width_all(1)
    badge.set_corner_radius_all(13)
    badge.content_margin_left = 10
    badge.content_margin_right = 10
    badge.content_margin_top = 7
    badge.content_margin_bottom = 7
    logo.add_theme_stylebox_override("panel", badge)
    logo.add_child(ThemeFactory.make_label("S", 25, ThemeFactory.AMBER, true))
    row.add_child(logo)
    var brand := VBoxContainer.new()
    brand.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    brand.add_theme_constant_override("separation", 0)
    brand.add_child(ThemeFactory.make_label("SILVIA EKRAN", 15, ThemeFactory.TEXT, true))
    brand.add_child(ThemeFactory.make_label("Sılvıa Studıo · Komuta Merkezi", 12, ThemeFactory.MUTED))
    row.add_child(brand)
    var online := ThemeFactory.make_badge("● Canlı", ThemeFactory.GREEN if AppStore.is_online else ThemeFactory.MUTED)
    row.add_child(online)
    return row

func _build_navigation() -> Control:
    var bar := PanelContainer.new()
    bar.add_theme_stylebox_override("panel", ThemeFactory.panel_style(18, Color("#101927")))
    var row := HBoxContainer.new()
    row.add_theme_constant_override("separation", 3)
    bar.add_child(row)
    nav_buttons.clear()
    for index in range(TABS.size()):
        var info: Dictionary = TABS[index]
        var button := Button.new()
        button.text = "%s\n%s" % [info.glyph, info.name]
        button.custom_minimum_size.y = 54
        button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
        button.add_theme_font_size_override("font_size", 12)
        button.add_theme_color_override("font_color", ThemeFactory.AMBER if index == active_tab else ThemeFactory.MUTED)
        button.add_theme_stylebox_override("normal", ThemeFactory.button_style(index == active_tab, false, index == active_tab))
        button.pressed.connect(_open_tab.bind(index))
        ThemeFactory.add_press_animation(button)
        nav_buttons.append(button)
        row.add_child(button)
    return bar

func _open_tab(index: int) -> void:
    active_tab = index
    if not content_host or not is_instance_valid(content_host):
        return
    for child in content_host.get_children():
        child.queue_free()
    var scene := load(str(TABS[index].scene)) as PackedScene
    if scene == null:
        _show_toast("Sekme açılamadı.", true)
        return
    var view := scene.instantiate()
    view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    content_host.add_child(view)
    for i in range(nav_buttons.size()):
        nav_buttons[i].add_theme_color_override("font_color", ThemeFactory.AMBER if i == index else ThemeFactory.MUTED)
        nav_buttons[i].add_theme_stylebox_override("normal", ThemeFactory.button_style(i == index, false, i == index))

func _on_auth_changed(_authenticated: bool) -> void:
    _route()

func _show_toast(message: String, is_error: bool) -> void:
    if not shell or not is_instance_valid(shell):
        return
    if toast_label and is_instance_valid(toast_label):
        toast_label.queue_free()
    toast_label = ThemeFactory.make_label(message, 14, ThemeFactory.RED if is_error else ThemeFactory.AMBER)
    toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    toast_label.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
    toast_label.offset_left = 16
    toast_label.offset_right = -16
    toast_label.offset_bottom = -82
    toast_label.offset_top = -128
    toast_label.add_theme_stylebox_override("normal", ThemeFactory.panel_style(12, Color("#182438")))
    shell.add_child(toast_label)
    get_tree().create_timer(3.2).timeout.connect(func():
        if is_instance_valid(toast_label):
            toast_label.queue_free()
    )
