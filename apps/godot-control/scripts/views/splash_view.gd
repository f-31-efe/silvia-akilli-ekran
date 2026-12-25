extends Control

signal finished

func _ready() -> void:
    var backdrop := ColorRect.new()
    backdrop.color = ThemeFactory.BG
    backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(backdrop)
    var center := CenterContainer.new()
    center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(center)
    var stack := VBoxContainer.new()
    stack.alignment = BoxContainer.ALIGNMENT_CENTER
    stack.add_theme_constant_override("separation", 12)
    center.add_child(stack)
    var mark := ThemeFactory.make_label("SILVIA EKRAN", 34, ThemeFactory.TEXT, true)
    mark.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    stack.add_child(mark)
    var studio := ThemeFactory.make_label("Sılvıa Studıo", 17, ThemeFactory.AMBER, true)
    studio.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    stack.add_child(studio)
    var byline := ThemeFactory.make_label("YEREL AĞ · MOBİL KOMUTA", 11, ThemeFactory.MUTED)
    byline.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    stack.add_child(byline)
    modulate.a = 0.0
    var tween := create_tween()
    tween.tween_property(self, "modulate:a", 1.0, 0.48).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
    tween.tween_interval(0.8)
    tween.tween_property(self, "modulate:a", 0.0, 0.45).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
    tween.finished.connect(func(): finished.emit())
