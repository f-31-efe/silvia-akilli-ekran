extends RefCounted
class_name ViewHelpers

static func build_page(owner: Control, title: String, subtitle: String = "") -> VBoxContainer:
    var margin := MarginContainer.new()
    margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    margin.add_theme_constant_override("margin_left", 18)
    margin.add_theme_constant_override("margin_right", 18)
    margin.add_theme_constant_override("margin_top", 14)
    margin.add_theme_constant_override("margin_bottom", 12)
    owner.add_child(margin)
    var scroll := ScrollContainer.new()
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
    margin.add_child(scroll)
    var stack := VBoxContainer.new()
    stack.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    stack.add_theme_constant_override("separation", 14)
    scroll.add_child(stack)
    stack.add_child(ThemeFactory.make_label(title, 25, ThemeFactory.TEXT, true))
    if not subtitle.is_empty():
        stack.add_child(ThemeFactory.make_label(subtitle, 14, ThemeFactory.MUTED))
    return stack

static func add_card(parent: Container, title: String = "") -> VBoxContainer:
    var panel := ThemeFactory.make_card()
    panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    parent.add_child(panel)
    var content := VBoxContainer.new()
    content.add_theme_constant_override("separation", 11)
    panel.add_child(content)
    if not title.is_empty():
        content.add_child(ThemeFactory.make_label(title, 17, ThemeFactory.TEXT, true))
    return content

static func add_separator(parent: Container) -> void:
    var line := HSeparator.new()
    line.add_theme_color_override("separator", ThemeFactory.BORDER)
    parent.add_child(line)

static func add_message(parent: Container, text: String, error: bool = false) -> Label:
    var label := ThemeFactory.make_label(text, 13, ThemeFactory.RED if error else ThemeFactory.MUTED)
    label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    parent.add_child(label)
    return label

static func device_online(device: Dictionary) -> bool:
    return str(device.get("status", "")).to_lower() in ["online", "active", "çevrimiçi"]

static func relative_time(value: String) -> String:
    if value.is_empty():
        return "Henüz görülmedi"
    var unix := Time.get_unix_time_from_datetime_string(value)
    if unix <= 0:
        return value
    var seconds := maxi(0, int(Time.get_unix_time_from_system() - unix))
    if seconds < 60:
        return "%d sn önce" % seconds
    if seconds < 3600:
        return "%d dk önce" % int(seconds / 60)
    if seconds < 86400:
        return "%d sa önce" % int(seconds / 3600)
    return "%d gün önce" % int(seconds / 86400)

static func clear_children(node: Node) -> void:
    for child in node.get_children():
        child.queue_free()
