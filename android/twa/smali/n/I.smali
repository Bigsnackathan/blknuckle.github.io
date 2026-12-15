.class public final synthetic Ln/I;
.super Ljava/lang/Object;
.source "SourceFile"

# interfaces
.implements Ljava/lang/Runnable;


# instance fields
.field public final synthetic a:Ln/L;

.field public final synthetic b:Lf/q;

.field public final synthetic c:Lo/e;

.field public final synthetic d:Ljava/lang/Runnable;


# direct methods
.method public synthetic constructor <init>(Ln/L;Lf/q;Lo/e;Ljava/lang/Runnable;)V
    .locals 0

    .line 1
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    iput-object p1, p0, Ln/I;->a:Ln/L;

    iput-object p2, p0, Ln/I;->b:Lf/q;

    iput-object p3, p0, Ln/I;->c:Lo/e;

    iput-object p4, p0, Ln/I;->d:Ljava/lang/Runnable;

    return-void
.end method


# virtual methods
.method public final run()V
    .locals 4

    .line 1
    iget-object v0, p0, Ln/I;->a:Ln/L;

    iget-object v1, p0, Ln/I;->b:Lf/q;

    iget-object v2, p0, Ln/I;->c:Lo/e;

    iget-object v3, p0, Ln/I;->d:Ljava/lang/Runnable;

    invoke-static {v0, v1, v2, v3}, Ln/L;->e(Ln/L;Lf/q;Lo/e;Ljava/lang/Runnable;)V

    return-void
.end method
