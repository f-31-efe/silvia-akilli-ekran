extends RefCounted
class_name ThemeFactory

const BG := Color("#0B111B")
const SURFACE := Color("#131B2B")
const BORDER := Color("#243047")
const TEXT := Color("#F4F6FA")
const MUTED := Color("#9AA8BD")
const AMBER := Color("#F59E0B")
const ORANGE := Color("#EA580C")
const GREEN := Color("#34D399")
const RED := Color("#FB7185")

static func panel_style(radius: int = 20, fill: Color = SURFACE) -> StyleBoxFlat:
    var box := StyleBoxFlat.new()
    box.bg_color = fill
    box.border_color = BORDER
    box.set_border_width_all(1)
    box.set_corner_radius_all(radius)
    box.content_margin_left = 18
    box.content_margin_right = 18
    box.content_margin_top = 16
    box.content_margin_bottom = 16
    return box

static func button_style(hovered: bool = false, pressed: bool = false, primary: bool = false) -> StyleBoxFlat:
    var box := StyleBoxFlat.new()
    box.bg_color = (Color("#D97706") if pressed else Color("#F59E0B")) if primary else (Color("#202C40") if hovered else Color("#172235"))
    box.border_color = AMBER if primary else BORDER
    box.set_border_width_all(1)
    box.set_corner_radius_all(14)
    box.content_margin_left = 14
    box.content_margin_right = 14
    box.content_margin_top = 11
    box.content_margin_bottom = 11
    return box

static func apply_button(button: Button, primary: bool = false) -> void:
    button.add_theme_stylebox_override("normal", button_style(false, false, primary))
    button.add_theme_stylebox_override("hover", button_style(true, false, primary))
    button.add_theme_stylebox_override("pressed", button_style(false, true, primary))
    button.add_theme_stylebox_override("focus", button_style(true, false, primary))
    button.add_theme_color_override("font_color", Color("#111827") if primary else TEXT)
    button.add_theme_color_override("font_hover_color", Color("#111827") if primary else TEXT)
    button.add_theme_font_size_override("font_size", 15)
    button.custom_minimum_size.y = 46

static func apply_card(control: Control, fill: Color = SURFACE) -> void:
    control.add_theme_stylebox_override("panel", panel_style(20, fill))

static func make_card() -> PanelContainer:
    var card := PanelContainer.new()
    apply_card(card)
    return card

static func make_label(text: String, size: int = 15, color: Color = TEXT, bold: bool = false) -> Label:
    var label := Label.new()
    label.text = text
    label.add_theme_font_size_override("font_size", size)
    label.add_theme_color_override("font_color", color)
    if bold:
        label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0))
    label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    return label

static func make_input(placeholder: String, secret: bool = false) -> LineEdit:
    var input := LineEdit.new()
    input.placeholder_text = placeholder
    input.secret = secret
    input.clear_button_enabled = true
    input.add_theme_stylebox_override("normal", panel_style(12, Color("#0F1725")))
    input.add_theme_stylebox_override("focus", panel_style(12, Color("#111C2D")))
    input.add_theme_color_override("font_color", TEXT)
    input.add_theme_color_override("font_placeholder_color", MUTED)
    input.add_theme_font_size_override("font_size", 15)
    input.custom_minimum_size.y = 48
    return input

static func make_badge(text: String, color: Color) -> Label:
    var badge := Label.new()
    badge.text = text
    badge.add_theme_font_size_override("font_size", 12)
    badge.add_theme_color_override("font_color", color)
    var style := StyleBoxFlat.new()
    style.bg_color = Color(color.r, color.g, color.b, 0.14)
    style.set_corner_radius_all(9)
    style.content_margin_left = 9
    style.content_margin_right = 9
    style.content_margin_top = 5
    style.content_margin_bottom = 5
    badge.add_theme_stylebox_override("normal", style)
    return badge

static func add_press_animation(button: Button) -> void:
    button.button_down.connect(func():
        var tween := button.create_tween()
        tween.tween_property(button, "scale", Vector2(0.97, 0.97), 0.08)
    )
    button.button_up.connect(func():
        var tween := button.create_tween()
        tween.tween_property(button, "scale", Vector2.ONE, 0.11)
    )
